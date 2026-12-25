import { Context, Hono } from "hono";
import { subscribe, unsubscribe } from "node:diagnostics_channel";
import { once } from "node:events";
import { Agent, get, IncomingMessage, Server } from "node:http";
import { connect, Socket } from "node:net";
import { text } from "node:stream/consumers";
import { setImmediate } from "node:timers/promises";
import { expect, onTestFinished, test } from "vitest";

import { NodeHttpServer, RequestLimits } from "./node-http-server";

// No test waits this long: a stop that waited for it would run into the time limit of the test.
const ENDLESS_GRACE_IN_MILLISECONDS = 60_000;

type LimitOfRequest = "headersTimeout" | "requestTimeout";

test("the server is reached at this computer only, on a port that the system chose", async (): Promise<void> => {
  const server: NodeHttpServer = await listenUntilTheTestEnds();

  expect(server.port).toBeGreaterThan(0);
  expect(server.address).toBe(`http://127.0.0.1:${server.port}`);
});

test("a port that another program has is refused and left to it", async (): Promise<void> => {
  const other: NodeHttpServer = await listenUntilTheTestEnds();

  await expect(NodeHttpServer.listen(other.port)).rejects.toMatchObject({
    name: "PortTakenError",
    message:
      `Another program already uses the port ${other.port}. ` +
      'Choose another one in the settings of claude-lens, such as {"port": 25368}.',
  });
});

test("a request that comes before the routes are ready is answered once they are", async (): Promise<void> => {
  const server: NodeHttpServer = await listenUntilTheTestEnds();
  const arrived: Promise<unknown> = nextRequestThatArrives();
  const socket: Socket = await send(server, "GET / HTTP/1.1\r\nHost: a\r\nConnection: close\r\n\r\n");
  await arrived;

  server.answerWith(applicationThatSays("ready"));

  expect(await text(socket)).toContain("ready");
});

test.each<[string, string, LimitOfRequest]>([
  ["headers", "GET / HTTP/1.1\r\nHost: a\r\n", "headersTimeout"],
  ["body", "POST / HTTP/1.1\r\nHost: a\r\nContent-Length: 1\r\n\r\n", "requestTimeout"],
])(
  "a sender that does not finish the %s of its request in time is cut off",
  async (_part: string, request: string, limit: LimitOfRequest): Promise<void> => {
    const server: NodeHttpServer = await listenUntilTheTestEnds({
      headersTimeout: 0,
      requestTimeout: 0,
      connectionsCheckingInterval: 10,
    });
    const arrived: Promise<{ server: Server }> = nextRequestThatArrives();
    await send(server, "GET / HTTP/1.1\r\nHost: a\r\n\r\n");
    const { server: receiver }: { server: Server } = await arrived;
    const connected: Promise<Socket> = nextConnection();
    const socket: Socket = await send(server, request);
    await untilRead(await connected, request.length);

    // The limit starts only now that the server has read all that this sender ever sends. On a busy computer, the sender
    // could otherwise still write to a connection that is closed already, and would then lose the answer.
    receiver[limit] = 20;

    expect(await text(socket)).toContain("408 Request Timeout");
  },
);

test("a request has 5 seconds for its headers and 10 in all", async (): Promise<void> => {
  const server: NodeHttpServer = await listenUntilTheTestEnds();
  const arrived: Promise<{ server: Server }> = nextRequestThatArrives();

  await send(server, "GET / HTTP/1.1\r\nHost: a\r\n\r\n");

  expect((await arrived).server).toMatchObject({ headersTimeout: 5000, requestTimeout: 10_000 });
});

test.each<[string, number, string]>([
  ["nearly 16 KB are read", 16_000, "200 OK"],
  ["more than 16 KB are refused", 16_385, "431 Request Header Fields Too Large"],
])("headers of %s", async (_name: string, length: number, status: string): Promise<void> => {
  const server: NodeHttpServer = await listenUntilTheTestEnds();
  server.answerWith(applicationThatSays("read"));

  const socket: Socket = await send(
    server,
    `GET / HTTP/1.1\r\nHost: a\r\nConnection: close\r\nA: ${"a".repeat(length)}\r\n\r\n`,
  );

  expect(await text(socket)).toContain(status);
});

test("an address that cannot be read is refused with the headers of every answer", async (): Promise<void> => {
  const server: NodeHttpServer = await listenUntilTheTestEnds();
  server.answerWith(applicationThatSays("never"));

  const socket: Socket = await send(server, "GET /..\\secret HTTP/1.1\r\nHost: a\r\nConnection: close\r\n\r\n");

  const answer: string = await text(socket);
  expect(answer).toContain("400 Bad Request");
  expect(answer.toLowerCase()).toContain("content-security-policy: default-src 'none'; frame-ancestors 'none'");
});

test("a stop lets a request finish, and then does not wait for a connection that the client keeps", async (): Promise<void> => {
  const server: NodeHttpServer = await NodeHttpServer.listen(0);
  const work: PromiseWithResolvers<string> = Promise.withResolvers<string>();
  const begun: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();
  const application = new Hono();
  application.get("/", async (context: Context): Promise<Response> => {
    begun.resolve(undefined);

    return context.text(await work.promise);
  });
  server.answerWith(application);
  const answer: Promise<string> = askOverAKeptConnection(server);
  await begun.promise;

  const stopped: Promise<void> = server.stop(ENDLESS_GRACE_IN_MILLISECONDS);
  work.resolve("finished");

  expect(await answer).toBe("finished");
  await expect(stopped).resolves.toBeUndefined();
  await expect(send(server, "")).rejects.toMatchObject({ code: "ECONNREFUSED" });
});

test("a stop cuts a request that does not finish in the time it is given", async (): Promise<void> => {
  const server: NodeHttpServer = await NodeHttpServer.listen(0);
  const arrived: Promise<unknown> = nextRequestThatArrives();
  const socket: Socket = await send(server, "GET / HTTP/1.1\r\nHost: a\r\n\r\n");
  await arrived;
  const cut: Promise<unknown> = once(socket, "close");

  await server.stop(10);

  await expect(cut).resolves.toBeDefined();
});

async function listenUntilTheTestEnds(limits?: RequestLimits): Promise<NodeHttpServer> {
  const server: NodeHttpServer = await NodeHttpServer.listen(0, limits);
  onTestFinished((): Promise<void> => server.stop(0));

  return server;
}

function applicationThatSays(answer: string): Hono {
  const application = new Hono();
  application.get("/", (context: Context): Response => context.text(answer));

  return application;
}

/** Node.js announces every request here before the server handles it. */
function nextRequestThatArrives(): Promise<{ server: Server }> {
  return new Promise((resolve: (request: { server: Server }) => void): void => {
    const hear = (message: unknown): void => resolve(message as { server: Server });
    subscribe("http.server.request.start", hear);
    onTestFinished((): void => {
      unsubscribe("http.server.request.start", hear);
    });
  });
}

/** Node.js announces the server's side of every connection here. */
function nextConnection(): Promise<Socket> {
  return new Promise((resolve: (socket: Socket) => void): void => {
    const hear = (message: unknown): void => resolve((message as { socket: Socket }).socket);
    subscribe("net.server.socket", hear);
    onTestFinished((): void => {
      unsubscribe("net.server.socket", hear);
    });
  });
}

/** Lets the server go on until it has read so many bytes, or until the connection is closed, as it is after the test. */
async function untilRead(socket: Socket, bytes: number): Promise<void> {
  while (socket.bytesRead < bytes && !socket.destroyed) {
    await setImmediate();
  }
}

async function send(server: NodeHttpServer, request: string): Promise<Socket> {
  const socket: Socket = connect(server.port, "127.0.0.1");
  // A server that cuts a connection can show as an error here, which is what some of these tests look for.
  socket.on("error", (): void => undefined);
  await once(socket, "connect");
  socket.write(request);

  return socket;
}

async function askOverAKeptConnection(server: NodeHttpServer): Promise<string> {
  const agent = new Agent({ keepAlive: true });
  onTestFinished((): void => agent.destroy());
  const [answer] = (await once(get(server.address, { agent }), "response")) as [IncomingMessage];

  return text(answer);
}
