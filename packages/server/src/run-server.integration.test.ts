import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { connect, Socket } from "node:net";
import { join } from "node:path";
import { afterEach, beforeEach, expect, MockInstance, onTestFinished, test, vi } from "vitest";

import { temporaryFolder } from "./configuration/temporary-folder.test-helper";
import { DatabaseNewerThanCodeError, LockFileReadOnlyError, ServerAlreadyRunningError, ServerLock } from "./database";
import { NodeHttpServer } from "./http-server";
import { builtWebApp } from "./http-server/web-app/built-web-app.test-helper";
import { Program } from "./node-program";
import { RunOptions, runServer } from "./run-server";

// No test waits this long: one that did would run into its time limit.
const ENDLESS_IN_MILLISECONDS = 60_000;
const PORT_OF_THE_TOOL = 25367;
const STOP: RequestInit = { method: "POST", headers: { "Content-Type": "application/json" } };

/** Stands in for the process, and keeps what the server tells the person who started it. */
class MadeUpProgram implements Program {
  readonly exits: number[] = [];
  readonly said: string[] = [];
  readonly warned: string[] = [];
  /** What its clock shows, in milliseconds. It stands still unless a test moves it. */
  time = 7000;
  private readonly firstWords: PromiseWithResolvers<string> = Promise.withResolvers<string>();
  private signalListener: () => void = (): void => undefined;

  /** Gives the address that the server tells once it listens. */
  async address(): Promise<string> {
    return /http:\S+/.exec(await this.firstWords.promise)?.[0] ?? "";
  }

  exit(code: number): void {
    this.exits.push(code);
  }

  now(): number {
    return this.time;
  }

  onSignal(listener: () => void): void {
    this.signalListener = listener;
  }

  say(message: string): void {
    this.said.push(message);
    this.firstWords.resolve(message);
  }

  signal(): void {
    this.signalListener();
  }

  warn(message: string): void {
    this.warned.push(message);
  }
}

// A mistake in the code could make a server of a test take the port at which a person uses the tool.
beforeEach((): void => {
  const listen: typeof NodeHttpServer.listen = NodeHttpServer.listen.bind(NodeHttpServer);
  vi.spyOn(NodeHttpServer, "listen").mockImplementation((port: number): Promise<NodeHttpServer> => {
    if (port === PORT_OF_THE_TOOL) {
      throw new Error("A test never listens on the port of the tool.");
    }

    return listen(port);
  });
});

afterEach((): void => {
  vi.restoreAllMocks();
});

test("a server says where it listens and ends with success after a signal", async (): Promise<void> => {
  const homeFolder: string = temporaryFolder();
  const program = new MadeUpProgram();

  const run: Promise<void> = runServer(homeFolder, optionsWith(program));
  const address: string = await program.address();
  program.signal();
  await run;

  expect(program.said).toEqual([`claude-lens listens on ${address}`]);
  expect(program.warned).toEqual([]);
  expect(program.exits).toEqual([0]);
  await expectLockToBeFree(homeFolder);
});

test("a server that is asked to stop answers first and ends with success", async (): Promise<void> => {
  const homeFolder: string = temporaryFolder();
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(homeFolder, optionsWith(program));

  const answer: Response = await fetch(`${await program.address()}/api/stop`, STOP);
  await run;

  expect(await answer.json()).toEqual({ stopping: true });
  expect(program.exits).toEqual([0]);
  await expectLockToBeFree(homeFolder);
});

test("the settings are read, warn about what is not known and give way to a port that is asked for", async (): Promise<void> => {
  const homeFolder: string = homeFolderWithSettings(`{ "port": ${PORT_OF_THE_TOOL}, "prot": 1 }`);
  const program = new MadeUpProgram();

  const run: Promise<void> = runServer(homeFolder, optionsWith(program));
  const address: string = await program.address();
  program.signal();
  await run;

  expect(address).not.toContain(String(PORT_OF_THE_TOOL));
  expect(program.warned).toEqual([expect.stringContaining('holds the setting "prot"')]);
});

test("the port of the settings is used when none is asked for", async (): Promise<void> => {
  const other: NodeHttpServer = await NodeHttpServer.listen(0);
  onTestFinished((): Promise<void> => other.stop(0));
  const homeFolder: string = homeFolderWithSettings(`{ "port": ${other.port} }`);
  const program = new MadeUpProgram();

  await runServer(homeFolder, { ...optionsWith(program), port: undefined });

  expect(program.warned).toEqual([
    expect.stringContaining(`claude-lens cannot start. Another program already uses the port ${other.port}.`),
  ]);
  expect(program.exits).toEqual([1]);
});

test("a setting with a wrong value ends the start in one line and makes nothing", async (): Promise<void> => {
  const homeFolder: string = homeFolderWithSettings('{ "port": 1 }');
  const program = new MadeUpProgram();

  await runServer(homeFolder, optionsWith(program));

  expect(program.warned).toEqual([expect.stringMatching(/^claude-lens cannot start\. The setting "port" in .*\.$/)]);
  expect(program.said).toEqual([]);
  expect(program.exits).toEqual([1]);
  expect(existsSync(join(homeFolder, ".claude-lens", "server.lock"))).toBe(false);
});

test.each<[Error]>([
  [new ServerAlreadyRunningError("the cause")],
  [new LockFileReadOnlyError("the cause")],
  [new DatabaseNewerThanCodeError(3, 2)],
])("a start that ends with %s tells it in one line", async (error: Error): Promise<void> => {
  vi.spyOn(ServerLock, "take").mockRejectedValue(error);
  const program = new MadeUpProgram();

  await runServer(temporaryFolder(), optionsWith(program));

  expect(program.warned).toEqual([`claude-lens cannot start. ${error.message}`]);
  expect(program.exits).toEqual([1]);
});

test("a failure that nobody foresaw is told with all that is known of it", async (): Promise<void> => {
  vi.spyOn(NodeHttpServer, "listen").mockRejectedValue(new Error("The network is down."));
  const program = new MadeUpProgram();

  await runServer(temporaryFolder(), optionsWith(program));

  expect(program.warned).toEqual([expect.stringMatching(/The network is down\.\n +at /)]);
  expect(program.exits).toEqual([1]);
});

test("a stop that fails is told and is no success", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), optionsWith(program));
  await program.address();
  vi.spyOn(ServerLock.prototype, "release").mockImplementation((): void => {
    throw new Error("The disk is gone.");
  });

  program.signal();
  await run;

  expect(program.warned).toEqual([expect.stringContaining("The disk is gone.")]);
  expect(program.exits).toEqual([1]);
});

test("a signal while the server starts ends the start, which is a success", async (): Promise<void> => {
  const homeFolder: string = temporaryFolder();
  const program = new MadeUpProgram();

  const run: Promise<void> = runServer(homeFolder, optionsWith(program));
  program.signal();
  await run;

  expect(program.said).toEqual([]);
  expect(program.warned).toEqual([]);
  expect(program.exits).toEqual([0]);
  expect(existsSync(join(homeFolder, ".claude-lens", "history.db"))).toBe(false);
  await expectLockToBeFree(homeFolder);
});

test.each<[string, number]>([
  ["at the same moment", 0],
  ["a millisecond later", 1],
  ["half a second later", 500],
])(
  "a signal that comes again %s is the same wish, and the stop goes on in order",
  async (_name: string, later: number): Promise<void> => {
    const homeFolder: string = temporaryFolder();
    const program = new MadeUpProgram();
    const run: Promise<void> = runServer(homeFolder, { ...optionsWith(program), grace: 20 });
    // Holds the stop up, so that the second signal comes while it is under way.
    await hangingRequest(await program.address());

    program.signal();
    program.time += later;
    program.signal();
    await run;

    expect(program.exits).toEqual([0]);
    await expectLockToBeFree(homeFolder);
  },
);

test("a second wish to stop ends the program at once", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), {
    ...optionsWith(program),
    grace: ENDLESS_IN_MILLISECONDS,
  });
  const socket: Socket = await hangingRequest(await program.address());
  program.signal();
  const afterTheFirst: number[] = [...program.exits];

  program.time += 501;
  program.signal();

  expect(afterTheFirst).toEqual([]);
  expect(program.exits).toEqual([1]);
  socket.destroy();
  await run;
});

test("the half second counts from the first signal, however many follow", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), {
    ...optionsWith(program),
    grace: ENDLESS_IN_MILLISECONDS,
  });
  const socket: Socket = await hangingRequest(await program.address());
  program.signal();
  program.time += 300;
  program.signal();
  const afterTheSecond: number[] = [...program.exits];

  program.time += 300;
  program.signal();

  expect(afterTheSecond).toEqual([]);
  expect(program.exits).toEqual([1]);
  socket.destroy();
  await run;
});

test("a stop by request is no signal, so only the second signal after it ends the program at once", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), {
    ...optionsWith(program),
    grace: ENDLESS_IN_MILLISECONDS,
  });
  const address: string = await program.address();
  const socket: Socket = await hangingRequest(address);
  await fetch(`${address}/api/stop`, STOP);
  program.time += 501;
  program.signal();
  const afterTheFirst: number[] = [...program.exits];

  program.time += 501;
  program.signal();

  expect(afterTheFirst).toEqual([]);
  expect(program.exits).toEqual([1]);
  socket.destroy();
  await run;
});

test("a stop may take ten seconds unless a run says otherwise", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), optionsWith(program));
  await program.address();
  const timers: MockInstance<typeof setTimeout> = vi.spyOn(globalThis, "setTimeout");

  program.signal();

  expect(timers.mock.calls[0]?.[1]).toBe(10_000);
  await run;
});

test("a signal at the moment when the server is ready stops it", async (): Promise<void> => {
  const homeFolder: string = temporaryFolder();
  const program = new MadeUpProgram();
  vi.spyOn(program, "say").mockImplementation((): void => program.signal());

  await runServer(homeFolder, optionsWith(program));

  expect(program.exits).toEqual([0]);
  await expectLockToBeFree(homeFolder);
});

test("a stop that takes too long is given up", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), {
    ...optionsWith(program),
    grace: ENDLESS_IN_MILLISECONDS,
    longestStop: 20,
  });
  const socket: Socket = await hangingRequest(await program.address());

  program.signal();
  await vi.waitUntil((): boolean => program.exits.length > 0);

  expect(program.exits).toEqual([1]);
  expect(program.warned).toEqual(["claude-lens did not stop in time and was ended."]);
  socket.destroy();
  await run;
});

function optionsWith(program: Program): RunOptions {
  return { port: 0, program, webAppFolder: builtWebApp() };
}

function homeFolderWithSettings(settings: string): string {
  const homeFolder: string = temporaryFolder();
  mkdirSync(join(homeFolder, ".claude-lens"));
  writeFileSync(join(homeFolder, ".claude-lens", "settings.json"), settings);

  return homeFolder;
}

/** Opens a connection and sends a request whose body never comes, which holds up a stop. */
async function hangingRequest(address: string): Promise<Socket> {
  const { host, hostname, port }: URL = new URL(address);
  const socket: Socket = connect(Number(port), hostname);
  const interim: Promise<void> = new Promise((resolve: () => void): void => {
    socket.once("data", resolve);
  });
  // The server asks for the body, so the answer to this shows that the request has arrived.
  socket.write(
    `POST /api/unknown HTTP/1.1\r\nHost: ${host}\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n` +
      "Expect: 100-continue\r\n\r\n",
  );
  await interim;

  return socket;
}

async function expectLockToBeFree(homeFolder: string): Promise<void> {
  const lock: ServerLock = await ServerLock.take(join(homeFolder, ".claude-lens", "server.lock"), { longestWait: 0 });
  lock.release();
}
