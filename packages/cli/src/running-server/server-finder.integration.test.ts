import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, IncomingMessage, RequestListener, Server, ServerResponse } from "node:http";
import { AddressInfo, createServer as createTcpServer, Server as TcpServer, Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, Mock, onTestFinished, test, vi } from "vitest";

import { Finding, FoundServer, ServerFinder } from "./server-finder";
import { ServerHealth } from "@claude-lens/contract";
import { OPENING_LOCK_WAIT_IN_MILLISECONDS, ServerFile } from "@claude-lens/server";

// Only for tests in which no answer comes, so that no slow machine can make one of them fail.
const SHORT_WAIT_IN_MILLISECONDS = 50;
// Only an administrator can listen on this port, and nobody does. A port that was free a moment ago can be taken by now.
const PORT_OF_NOBODY = 1;
const HEALTH: ServerHealth = {
  name: "claude-lens",
  build: "0123456789ab",
  startedAt: "2026-12-24T13:20:00.000Z",
  processId: 4711,
  webApp: "ready",
};
const HEAD = "HTTP/1.1 200 OK\r\n";
const UPGRADE = "Connection: Upgrade\r\nUpgrade: websocket\r\n";

/** What a made-up program on the port was asked. */
interface Question {
  method: string | undefined;
  url: string | undefined;
  host: string | undefined;
  contentType: string | undefined;
  /** The connection, by the port at its other end. */
  from: number | undefined;
}

/** What is left of a server, and whether it counts as ended then. */
interface EndOfServer {
  isAlive: boolean;
  hasFile: boolean;
  listens: boolean;
  hasEnded: boolean;
}

test("a server that tells the same as its file runs, and is asked to stop over the same connection", async (): Promise<void> => {
  const questions: Question[] = [];
  const port: number = await portOf((request: IncomingMessage, response: ServerResponse): void => {
    questions.push(questionOf(request));
    response.end(JSON.stringify(HEALTH));
  });

  const found: Finding = await finderWith(port).find();
  const hasAnswered: boolean = await (found as FoundServer).askToStop();

  expect(found).toMatchObject({ state: "running", file: fileOf(port), health: HEALTH });
  expect(hasAnswered).toBe(true);
  const host = `127.0.0.1:${port}`;
  const from: number | undefined = questions[0]?.from;
  expect(questions).toEqual([
    { method: "GET", url: "/api/health", host, contentType: undefined, from },
    { method: "POST", url: "/api/stop", host, contentType: "application/json", from },
  ]);
});

test("a server whose connection is gone is not asked to stop, because another program can have its port by now", async (): Promise<void> => {
  const urls: (string | undefined)[] = [];
  const port: number = await portOf((request: IncomingMessage, response: ServerResponse): void => {
    urls.push(request.url);
    response.setHeader("Connection", "close").end(JSON.stringify(HEALTH));
  });
  const found: Finding = await finderWith(port).find();

  const hasAnswered: boolean = await (found as FoundServer).askToStop();

  expect(hasAnswered).toBe(false);
  expect(urls).toEqual(["/api/health"]);
});

test.each<[string, (response: ServerResponse) => unknown]>([
  [
    "another start",
    (response: ServerResponse): unknown => response.end(healthWith({ startedAt: "2026-12-24T13:20:00.001Z" })),
  ],
  ["another process", (response: ServerResponse): unknown => response.end(healthWith({ processId: 4712 }))],
  ["something else than a health", (response: ServerResponse): unknown => response.end("Hello")],
  [
    "a health behind more than 64 KB",
    (response: ServerResponse): unknown => response.end(" ".repeat(70_000) + healthWith({})),
  ],
  [
    "a health in front of more than 64 KB",
    (response: ServerResponse): unknown => response.end(healthWith({}) + " ".repeat(70_000)),
  ],
  [
    "a page elsewhere",
    (response: ServerResponse): unknown => response.writeHead(302, { Location: "/elsewhere" }).end(),
  ],
])(
  "a program that tells %s is not the server, and is asked nothing more",
  async (_name: string, answer: (response: ServerResponse) => unknown): Promise<void> => {
    const urls: (string | undefined)[] = [];
    const port: number = await portOf((request: IncomingMessage, response: ServerResponse): void => {
      urls.push(request.url);
      if (request.url === "/elsewhere") {
        response.end(JSON.stringify(HEALTH));
      } else {
        answer(response);
      }
    });

    const found: Finding = await finderWith(port).find();

    expect(found).toEqual({ state: "absent" });
    expect(urls).toEqual(["/api/health"]);
  },
);

test.each<[string, string]>([
  ["speaks no HTTP", "220 mail.example ESMTP\r\n"],
  ["changes to another protocol", `HTTP/1.1 101 Switching Protocols\r\n${UPGRADE}\r\n`],
])("a program that %s is not the server, and is left", async (_name: string, words: string): Promise<void> => {
  const closed: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();
  const port: number = await tcpPortOf((socket: Socket): void => {
    socket.on("close", (): void => closed.resolve(undefined));
    // Only a connection that is read tells its end.
    socket.resume();
    socket.write(words);
  });

  const found: Finding = await finderWith(port).find();

  expect(found).toEqual({ state: "absent" });
  // A command does not end while its connection is open.
  await closed.promise;
});

test.each<[string, (socket: Socket) => unknown]>([
  ["does not answer", (): void => undefined],
  ["does not end its answer", (socket: Socket): unknown => socket.write(`${HEAD}Content-Length: 1000\r\n\r\n{`)],
  ["closes the connection", (socket: Socket): unknown => socket.once("data", (): unknown => socket.destroy())],
  ["cuts its answer off", (socket: Socket): unknown => socket.end(`${HEAD}Content-Length: 1000\r\n\r\n{`)],
])(
  "a server whose process is there but that %s is silent",
  async (_name: string, behave: (socket: Socket) => unknown): Promise<void> => {
    const port: number = await tcpPortOf(behave);

    expect(await finderWith(port, { longestAnswer: SHORT_WAIT_IN_MILLISECONDS }).find()).toEqual({
      state: "silent",
      file: fileOf(port),
    });
  },
);

test("a server whose process is there but whose port nobody has is silent", async (): Promise<void> => {
  expect(await finderWith(PORT_OF_NOBODY).find()).toEqual({ state: "silent", file: fileOf(PORT_OF_NOBODY) });
});

test("nothing is asked when the process of the file is gone, because its port can belong to anybody", async (): Promise<void> => {
  const listener: Mock<RequestListener> = vi.fn((_request: IncomingMessage, response: ServerResponse): void => {
    response.end(JSON.stringify(HEALTH));
  });
  const port: number = await portOf(listener);
  const isAlive: Mock<(processId: number) => boolean> = vi.fn((): boolean => false);

  const found: Finding = await finderWith(port, { isAlive }).find();

  expect(found).toEqual({ state: "absent" });
  expect(isAlive).toHaveBeenCalledExactlyOnceWith(4711);
  expect(listener).not.toHaveBeenCalled();
});

test("without a file there is no server, and no process is looked for", async (): Promise<void> => {
  const isAlive: Mock<(processId: number) => boolean> = vi.fn((): boolean => true);

  const found: Finding = await new ServerFinder(join(temporaryFolder(), "server.json"), isAlive).find();

  expect(found).toEqual({ state: "absent" });
  expect(isAlive).not.toHaveBeenCalled();
});

test("a server has twice as long to answer as it waits for a locked database unless its finder says otherwise", async (): Promise<void> => {
  const timeout: Mock = vi.spyOn(AbortSignal, "timeout");
  onTestFinished((): void => timeout.mockRestore());

  await finderWith(PORT_OF_NOBODY).find();

  expect(timeout).toHaveBeenCalledExactlyOnceWith(2 * OPENING_LOCK_WAIT_IN_MILLISECONDS);
});

test("a server is found in the process that it is looked for in", async (): Promise<void> => {
  const port: number = await portOf((_request: IncomingMessage, response: ServerResponse): void => {
    response.end(JSON.stringify(HEALTH));
  });

  const found: Finding = await finderWith(port).findProcess(HEALTH.processId, 5000);

  expect(found).toMatchObject({ state: "running", file: fileOf(port), health: HEALTH });
});

test("nothing is asked while the file names another process than the one that is looked for", async (): Promise<void> => {
  const listener: Mock<RequestListener> = vi.fn((_request: IncomingMessage, response: ServerResponse): void => {
    response.end(JSON.stringify(HEALTH));
  });
  const finder: ServerFinder = finderWith(await portOf(listener));

  const found: Finding = await finder.findProcess(4712, 5000);

  expect(found).toEqual({ state: "absent" });
  expect(listener).not.toHaveBeenCalled();
});

test.each([
  [0.5, 1],
  [2000.1, 2001],
  [60_000, 2 * OPENING_LOCK_WAIT_IN_MILLISECONDS],
])(
  "a process that has %d milliseconds left to answer is waited for %d",
  async (longestAnswer: number, limit: number): Promise<void> => {
    const timeout: Mock = vi.spyOn(AbortSignal, "timeout");
    onTestFinished((): void => timeout.mockRestore());

    await finderWith(PORT_OF_NOBODY).findProcess(HEALTH.processId, longestAnswer);

    expect(timeout).toHaveBeenCalledExactlyOnceWith(limit);
  },
);

test.each<[string, EndOfServer]>([
  ["process is gone", { isAlive: false, hasFile: true, listens: true, hasEnded: true }],
  [
    "process still has its ID, but not its file and its port",
    { isAlive: true, hasFile: false, listens: false, hasEnded: true },
  ],
  ["process and file are there", { isAlive: true, hasFile: true, listens: false, hasEnded: false }],
  ["process and port are there", { isAlive: true, hasFile: false, listens: true, hasEnded: false }],
])(
  "whether a server has ended when its %s",
  async (_name: string, { isAlive, hasFile, listens, hasEnded }: EndOfServer): Promise<void> => {
    const port: number = listens ? await portOf((): void => undefined) : PORT_OF_NOBODY;
    const serverFile: string = hasFile ? serverFileOf(port) : join(temporaryFolder(), "server.json");

    const finder = new ServerFinder(serverFile, (): boolean => isAlive);

    expect(await finder.hasEnded(fileOf(port))).toBe(hasEnded);
  },
);

test.each<[string, Partial<ServerFile>]>([
  ["another process", { processId: 4712 }],
  ["another start", { startedAt: "2026-12-24T13:20:00.001Z" }],
])(
  "a server has ended when its file names %s, because the next one writes there only after it",
  async (_name: string, server: Partial<ServerFile>): Promise<void> => {
    const finder: ServerFinder = finderWith(PORT_OF_NOBODY);

    expect(await finder.hasEnded({ ...fileOf(PORT_OF_NOBODY), ...server })).toBe(true);
  },
);

/** Finds a server whose process is there and that has the usual time to answer, unless the test says otherwise. */
function finderWith(
  port: number,
  { isAlive, longestAnswer }: { isAlive?: (processId: number) => boolean; longestAnswer?: number } = {},
): ServerFinder {
  return new ServerFinder(serverFileOf(port), isAlive ?? ((): boolean => true), longestAnswer);
}

function serverFileOf(port: number): string {
  const file: string = join(temporaryFolder(), "server.json");
  writeFileSync(file, JSON.stringify(fileOf(port)));

  return file;
}

function fileOf(port: number): ServerFile {
  return { port, processId: HEALTH.processId, startedAt: HEALTH.startedAt };
}

function healthWith(changes: Partial<ServerHealth>): string {
  return JSON.stringify({ ...HEALTH, ...changes });
}

function questionOf({ headers, method, socket, url }: IncomingMessage): Question {
  return { method, url, host: headers.host, contentType: headers["content-type"], from: socket.remotePort };
}

function temporaryFolder(): string {
  const folder: string = mkdtempSync(join(tmpdir(), "claude-lens-finder-"));
  onTestFinished((): void => rmSync(folder, { recursive: true }));

  return folder;
}

async function portOf(listener: RequestListener): Promise<number> {
  const server: Server = createServer(listener);
  onTestFinished((): void => {
    server.close();
    server.closeAllConnections();
  });

  return portThatListens(server);
}

async function tcpPortOf(listener: (socket: Socket) => unknown): Promise<number> {
  const sockets: Socket[] = [];
  const server: TcpServer = createTcpServer((socket: Socket): void => {
    sockets.push(socket);
    // The other side ends its connection when the test has seen enough.
    socket.on("error", (): void => undefined);
    listener(socket);
  });
  onTestFinished((): void => {
    server.close();
    sockets.forEach((socket: Socket): unknown => socket.destroy());
  });

  return portThatListens(server);
}

async function portThatListens(server: TcpServer): Promise<number> {
  await new Promise((resolve: (nothing: undefined) => void): void => {
    server.listen(0, "127.0.0.1", (): void => resolve(undefined));
  });

  return (server.address() as AddressInfo).port;
}
