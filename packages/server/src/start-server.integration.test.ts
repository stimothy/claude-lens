import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { connect, Socket } from "node:net";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { text } from "node:stream/consumers";
import { afterEach, expect, Mock, MockInstance, onTestFinished, test, vi } from "vitest";

import { Configuration, readConfiguration } from "./configuration";
import { temporaryFolder } from "./configuration/temporary-folder.test-helper";
import { openDatabase, ServerLock } from "./database";
import { NodeHttpServer, readWebApp } from "./http-server";
import { buildIdOf } from "./http-server/build/build-id";
import { builtWebApp, PAGE } from "./http-server/web-app/built-web-app.test-helper";
import { claudeModelCatalog } from "./pricing";
import { ApiCall, FactOwner, TranscriptSection } from "./sessions";
import { DatabaseSessionRepository } from "./sessions/database-session-repository";
import { CallSlice } from "./sessions/figures/call-repository";
import { DatabaseCallRepository } from "./sessions/figures/database-call-repository";
import {
  aCall,
  anAgentFile,
  aProgress,
  aRecap,
  aSection,
  aStart,
  aTitle,
  aTurn,
  aWorktree,
  mainOf,
} from "./sessions/transcript-section.test-helper";
import { RunningServer, StartOptions, startServer } from "./start-server";
import { SessionModel } from "@claude-lens/contract";

// The tests run the source, which has no ID, so they can only see what the ID is made from.
vi.mock("./http-server/build/build-id", { spy: true });

const NEWER_VERSION = 1_000_000;
const MANY_SLICES = 20_000;

interface Stops {
  stop: (this: NodeHttpServer, grace: number) => Promise<void>;
}

/** Slices that a test can count while the server reads them. */
interface EndlessSlices {
  slices: () => number;
  /** Ends when the first slice is read. */
  hasBegun: Promise<undefined>;
}

interface Closes {
  close: (this: DatabaseSync) => void;
}

afterEach((): void => {
  vi.restoreAllMocks();
});

test("a server that starts for the first time makes its files, shows the web app and tells its health", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const beforeTheStart: number = Date.now();

  const server: RunningServer = await startUntilTheTestEnds(configuration);

  const page: Response = await fetch(server.address);
  expect(await page.text()).toBe(PAGE);
  expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  const health = (await (await fetch(`${server.address}/api/health`)).json()) as Record<string, unknown>;
  expect(health).toEqual({
    name: "claude-lens",
    build: null,
    startedAt: expect.any(String) as unknown,
    processId: process.pid,
    webApp: "ready",
  });
  expect(Date.parse(String(health.startedAt))).toBeGreaterThanOrEqual(beforeTheStart);
  expect(server.warnings).toEqual([]);
  expect(readdirSync(configuration.dataFolder)).toEqual(expect.arrayContaining(["history.db", "server.lock"]));
});

test("the ID of the build covers the web app that the server shows", async (): Promise<void> => {
  const webAppFolder: string = builtWebApp();
  vi.mocked(buildIdOf).mockReturnValueOnce("0123456789ab");

  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest(), { webAppFolder });

  expect(buildIdOf).toHaveBeenCalledExactlyOnceWith(__dirname, readWebApp(webAppFolder).files);
  expect(await (await fetch(`${server.address}/api/health`)).json()).toMatchObject({ build: "0123456789ab" });
});

test("the web app is shown from memory, so a build that is made meanwhile does not mix with it", async (): Promise<void> => {
  const webAppFolder: string = builtWebApp();
  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest(), { webAppFolder });

  rmSync(webAppFolder, { recursive: true });

  expect(await (await fetch(server.address)).text()).toBe(PAGE);
});

test("the wish to stop reaches the owner of the server, also from a request that tells no length", async (): Promise<void> => {
  const requestStop: Mock<() => void> = vi.fn<() => void>();
  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest(), { requestStop });

  const answer: string = await sendRaw(
    server,
    "POST /api/stop HTTP/1.1\r\nHost: @\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n",
  );

  expect(answer).toContain("202 Accepted");
  expect(requestStop).toHaveBeenCalledTimes(1);
});

test("the sessions of the history are shown, with their figures, whether they run and nothing else of their text", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveSession(configuration, "session-1", { running: true });
  haveSession(configuration, "session-2", { running: false });

  const server: RunningServer = await startUntilTheTestEnds(configuration);

  const list: Response = await fetch(`${server.address}/api/sessions?limit=1`);
  expect(list.headers.get("cache-control")).toBe("no-store");
  expect(await list.json()).toMatchObject({
    sessions: [{ id: "session-2", title: "Cakes", project: "/made-up/bakery", running: "notRunning", calls: 1 }],
    next: expect.any(String) as unknown,
  });
  const details: Response = await fetch(`${server.address}/api/sessions/session-1`);
  const text: string = await details.text();
  expect(JSON.parse(text)).toMatchObject({ id: "session-1", running: "running", usage: { bite: 1000 } });
  expect(text).not.toMatch(/Bake a cake|The cake is in the oven|Count the sacks|worktree-oven/);
  const series: Response = await fetch(`${server.address}/api/sessions/session-1/series?points=1`);
  expect(await series.json()).toMatchObject({ axis: "time", buckets: [{ calls: 1, bite: { runningTotal: 1000 } }] });
});

test("the model of a call that is no name is held back wherever a session is told", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const itself: Partial<ApiCall> = { owner: mainOf("session-1"), turn: null };
  haveSection(configuration, {
    calls: [
      aCall({ ...itself, messageId: "a", model: "SECRET words" }),
      aCall({ ...itself, messageId: "b", model: "SECRET\nlines" }),
    ],
  });
  const server: RunningServer = await startUntilTheTestEnds(configuration);

  const [list, details, series]: string[] = await Promise.all(
    ["", "/session-1", "/session-1/series"].map(async (path: string): Promise<string> =>
      (await fetch(`${server.address}/api/sessions${path}`)).text(),
    ),
  );

  const withheld: SessionModel = { id: "<withheld>", name: null };
  expect(JSON.parse(list ?? "")).toMatchObject({ sessions: [{ calls: 2, models: [withheld] }] });
  expect(JSON.parse(details ?? "")).toMatchObject({ models: [withheld], context: { model: withheld } });
  expect([list, details, series].join("\n")).not.toContain("SECRET");
});

test.each(["", "/session-1", "/session-1/series"])(
  "the server answers others while it works on /api/sessions%s, and stops working when the page leaves",
  async (path: string): Promise<void> => {
    const configuration: Configuration = configurationOfTheTest();
    haveSession(configuration, "session-1", { running: false });
    const server: RunningServer = await startUntilTheTestEnds(configuration);
    const { slices, hasBegun }: EndlessSlices = haveAlmostEndlessSlices();
    const page = new AbortController();
    const asked: Promise<unknown> = fetch(`${server.address}/api/sessions${path}`, { signal: page.signal }).catch(
      (error: unknown): unknown => error,
    );

    await hasBegun;
    const health: Response = await fetch(`${server.address}/api/health`);
    const slicesUntilHealth: number = slices();
    page.abort();
    await asked;
    // The work goes on by at least one slice for each request that is answered beside it, until it stops.
    let slicesBefore: number;
    do {
      slicesBefore = slices();
      await fetch(`${server.address}/api/health`);
    } while (slices() !== slicesBefore);

    expect(health.status).toBe(200);
    expect(slicesUntilHealth).toBeLessThan(MANY_SLICES);
    expect(slices()).toBeLessThan(MANY_SLICES);
  },
);

test("the addresses of the sessions answer nothing else and change nothing", async (): Promise<void> => {
  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest());
  const change: RequestInit = { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" };

  const answers: [number, unknown][] = await Promise.all(
    [
      fetch(`${server.address}/api/sessions/session-1`),
      fetch(`${server.address}/api/sessions?limit=0`),
      fetch(`${server.address}/api/sessions`, change),
      fetch(`${server.address}/api/sessions`),
    ].map(async (request: Promise<Response>): Promise<[number, unknown]> => {
      const answer: Response = await request;

      return [answer.status, await answer.json()];
    }),
  );

  expect(answers).toEqual([
    [404, { error: "not-found" }],
    [400, { error: "bad-request", parameter: "limit" }],
    [404, { error: "not-found" }],
    [200, { sessions: [], next: null }],
  ]);
});

test("a history that breaks while the server runs answers 503, and a mistake is logged without what it quotes", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const log: MockInstance<typeof console.error> = vi.spyOn(console, "error").mockReturnValue(undefined);
  const server: RunningServer = await startUntilTheTestEnds(configuration);
  const other = new DatabaseSync(configuration.databaseFile);
  onTestFinished((): void => other.close());

  other.exec("INSERT INTO session (claude_session_id) VALUES ('SECRET'); INSERT INTO agent (session_id) VALUES (1)");
  vi.spyOn(Date.prototype, "toISOString").mockImplementationOnce((): never => {
    throw new RangeError("SECRET");
  });
  other.exec("UPDATE agent SET started_at = 1000");
  const mistaken: Response = await fetch(`${server.address}/api/sessions`);
  other.exec("ALTER TABLE agent RENAME TO lost");
  const broken: Response = await fetch(`${server.address}/api/sessions`);

  expect([mistaken.status, await mistaken.json()]).toEqual([500, { error: "internal-error" }]);
  expect([broken.status, await broken.json()]).toEqual([503, { error: "history-unavailable" }]);
  expect(log).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^RangeError: <withheld>\n {4}at /));
});

test.each<[string, string, string]>([
  ["an address on another server", "GET http://evil.example/ HTTP/1.1\r\nHost: @", "403 Forbidden"],
  ["an address that holds the own name", "GET http://@/ HTTP/1.1\r\nHost: @", "200 OK"],
  ["another name", "GET / HTTP/1.1\r\nHost: evil.example", "403 Forbidden"],
  ["another protocol to talk on", "GET / HTTP/1.1\r\nHost: evil.example\r\nUpgrade: websocket", "403 Forbidden"],
])("a request with %s is checked", async (_name: string, request: string, answer: string): Promise<void> => {
  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest());

  expect(await sendRaw(server, `${request}\r\nConnection: close\r\n\r\n`)).toContain(answer);
});

test("a server without a build of the web app starts and says what is missing", async (): Promise<void> => {
  const webAppFolder: string = join(temporaryFolder(), "dist");

  const server: RunningServer = await startUntilTheTestEnds(
    { ...configurationOfTheTest(), warnings: ["A setting is not known."] },
    { webAppFolder },
  );

  expect((await fetch(server.address)).status).toBe(503);
  expect(await (await fetch(`${server.address}/api/health`)).json()).toMatchObject({ webApp: "missing" });
  expect(server.warnings).toEqual([
    "A setting is not known.",
    `The build of the web app in ${webAppFolder} cannot be read.`,
  ]);
});

test("a second server with the same data folder is refused, whatever its port", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const first: RunningServer = await startUntilTheTestEnds(configuration);

  await expect(startServer(configuration, optionsOfTheTest())).rejects.toMatchObject({
    name: "ServerAlreadyRunningError",
  });

  expect((await fetch(first.address)).status).toBe(200);
});

test("a server that does not get the lock takes no port and makes no database", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  mkdirSync(configuration.dataFolder);
  const lock: ServerLock = await ServerLock.take(configuration.lockFile);
  onTestFinished((): void => lock.release());
  const servers: NodeHttpServer[] = serversThatListen();

  await expect(startServer(configuration, optionsOfTheTest())).rejects.toMatchObject({
    name: "ServerAlreadyRunningError",
  });

  expect(servers).toEqual([]);
  expect(existsSync(configuration.databaseFile)).toBe(false);
});

test("a server whose port is taken gives its lock back and makes no database", async (): Promise<void> => {
  const other: NodeHttpServer = await NodeHttpServer.listen(0);
  onTestFinished((): Promise<void> => other.stop(0));
  const configuration: Configuration = { ...configurationOfTheTest(), port: other.port };

  await expect(startServer(configuration, optionsOfTheTest())).rejects.toMatchObject({ name: "PortTakenError" });

  expect(existsSync(configuration.databaseFile)).toBe(false);
  await expectLockToBeFree(configuration);
});

test("a server whose database is refused gives its lock and its port back", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  await (await startServer(configuration, optionsOfTheTest())).stop();
  const database = new DatabaseSync(configuration.databaseFile);
  database.exec(`PRAGMA user_version = ${NEWER_VERSION}`);
  database.close();
  const servers: NodeHttpServer[] = serversThatListen();

  await expect(startServer(configuration, optionsOfTheTest())).rejects.toMatchObject({
    name: "DatabaseNewerThanCodeError",
  });

  expect(servers).toHaveLength(1);
  await expect(fetch(servers[0]?.address ?? "")).rejects.toThrow("fetch failed");
  await expectLockToBeFree(configuration);
});

test("a start that fails with the database open closes it before it gives the lock back", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  await (await startServer(configuration, optionsOfTheTest())).stop();
  const database = new DatabaseSync(configuration.databaseFile);
  database.exec("ALTER TABLE session_title RENAME TO lost");
  database.close();
  const closed: string[] = filesThatAreClosed();

  await expect(startServer(configuration, optionsOfTheTest())).rejects.toThrow("no such table: session_title");

  // The first one is the look at the version of the database, which has a connection of its own.
  expect(closed).toEqual([
    expect.stringMatching(/history\.db$/),
    expect.stringMatching(/history\.db$/),
    expect.stringMatching(/server\.lock$/),
  ]);
  await expectLockToBeFree(configuration);
});

test("a stop ends the requests, then the database and the lock last", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const server: RunningServer = await startServer(configuration, optionsOfTheTest());
  const ended: string[] = filesThatAreClosed();
  const requests: Stops = NodeHttpServer.prototype;
  const stop: Stops["stop"] = requests.stop;
  vi.spyOn(NodeHttpServer.prototype, "stop").mockImplementation(async function (
    this: NodeHttpServer,
    grace: number,
  ): Promise<void> {
    await stop.call(this, grace);
    ended.push("requests");
  });

  await server.stop();

  expect(ended).toEqual(["requests", expect.stringMatching(/history\.db$/), expect.stringMatching(/server\.lock$/)]);
  await expect(fetch(server.address)).rejects.toThrow("fetch failed");
});

test("open requests have two seconds to finish unless a stop says otherwise", async (): Promise<void> => {
  const server: RunningServer = await startServer(configurationOfTheTest(), optionsOfTheTest());
  const stop: MockInstance<NodeHttpServer["stop"]> = vi.spyOn(NodeHttpServer.prototype, "stop");

  await server.stop();

  expect(stop).toHaveBeenCalledExactlyOnceWith(2000);
});

test("a stop while a start waits for the lock ends it before it takes the port", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const stop = new AbortController();
  const servers: NodeHttpServer[] = serversThatListen();
  const running: RunningServer = await startUntilTheTestEnds(configuration);

  const start: Promise<RunningServer> = startServer(configuration, {
    ...optionsOfTheTest(),
    signal: stop.signal,
    lockPatience: {
      pause: async (): Promise<void> => {
        stop.abort();
        await running.stop();
      },
    },
  });

  await expect(start).rejects.toMatchObject({ name: "AbortError" });
  expect(servers).toHaveLength(1);
  await expectLockToBeFree(configuration);
});

test("a stop while a start takes the port ends it before it touches the database", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const stop = new AbortController();
  const servers: NodeHttpServer[] = serversThatListen((): void => stop.abort());

  const start: Promise<RunningServer> = startServer(configuration, { ...optionsOfTheTest(), signal: stop.signal });

  await expect(start).rejects.toMatchObject({ name: "AbortError" });
  expect(existsSync(configuration.databaseFile)).toBe(false);
  await expect(fetch(servers[0]?.address ?? "")).rejects.toThrow("fetch failed");
  await expectLockToBeFree(configuration);
});

function configurationOfTheTest(): Configuration {
  return { ...readConfiguration(temporaryFolder()), port: 0 };
}

function optionsOfTheTest(): StartOptions {
  return { requestStop: (): void => undefined, webAppFolder: builtWebApp(), lockPatience: { longestWait: 0 } };
}

async function startUntilTheTestEnds(
  configuration: Configuration,
  options: Partial<StartOptions> = {},
): Promise<RunningServer> {
  const server: RunningServer = await startServer(configuration, { ...optionsOfTheTest(), ...options });
  onTestFinished((): Promise<void> => server.stop());

  return server;
}

async function expectLockToBeFree({ lockFile }: Configuration): Promise<void> {
  const lock: ServerLock = await ServerLock.take(lockFile, { longestWait: 0 });
  lock.release();
}

/** Gives a list to which the file of every database that is closed from now on is added. */
function filesThatAreClosed(): string[] {
  const files: string[] = [];
  const connections: Closes = DatabaseSync.prototype;
  const close: Closes["close"] = connections.close;
  vi.spyOn(DatabaseSync.prototype, "close").mockImplementation(function (this: DatabaseSync): void {
    files.push(String(this.location()));
    close.call(this);
  });

  return files;
}

/** Gives every session so many slices of calls that nobody waits for the last one. An end keeps a mistake from hanging. */
function haveAlmostEndlessSlices(): EndlessSlices {
  let count = 0;
  const begin: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();
  vi.spyOn(DatabaseCallRepository.prototype, "sliceOf").mockImplementation((): CallSlice => {
    count += 1;
    begin.resolve(undefined);

    return { calls: [], next: count < MANY_SLICES ? { agentKey: 1, time: 0, callKey: count } : null };
  });

  return { slices: (): number => count, hasBegun: begin.promise };
}

/** Saves a session with everything that the history can hold, and gives it a marker if it runs. */
function haveSession(configuration: Configuration, sessionId: string, { running }: { running: boolean }): void {
  const { claudeFolder }: Configuration = configuration;
  const owner: FactOwner = mainOf(sessionId);
  haveSection(configuration, {
    sessionId,
    starts: [aStart({ owner })],
    turns: [aTurn({ owner })],
    recaps: [aRecap({ owner, turn: null, rowUuid: `recap of ${sessionId}` })],
    calls: [aPricedCall(owner)],
    worktrees: [aWorktree({ sessionId })],
    titles: [aTitle({ sessionId })],
    progress: aProgress({ fileId: sessionId, path: `/made-up/${sessionId}.jsonl` }),
  });
  if (running) {
    mkdirSync(join(claudeFolder, "sessions"), { recursive: true });
    writeFileSync(join(claudeFolder, "sessions", `${process.pid}.json`), JSON.stringify({ sessionId }));
  }
}

/** Saves a section, and what the small file of an agent of its session says. */
function haveSection({ dataFolder, databaseFile }: Configuration, changes: Partial<TranscriptSection>): void {
  mkdirSync(dataFolder, { recursive: true });
  const section: TranscriptSection = aSection(changes);
  const database: DatabaseSync = openDatabase(databaseFile);
  const repository = new DatabaseSessionRepository(database);
  repository.save(section);
  repository.saveAgentFiles([anAgentFile({ sessionId: section.sessionId })]);
  database.close();
}

/** A call whose BITE is 1,000, because it read nothing but 1,000 tokens that were not in the cache. */
function aPricedCall(owner: FactOwner): ApiCall {
  return aCall({
    owner,
    turn: null,
    messageId: `call of ${owner.sessionId}`,
    model: claudeModelCatalog().models[0]?.id ?? "",
    tokens: { uncachedInput: 1000, output: 0, fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0, cacheRead: 0 },
    serviceTier: "standard",
  });
}

/** Gives a list to which every server that takes a port from now on is added. */
function serversThatListen(afterwards: () => void = (): void => undefined): NodeHttpServer[] {
  const servers: NodeHttpServer[] = [];
  const listen: typeof NodeHttpServer.listen = NodeHttpServer.listen.bind(NodeHttpServer);
  vi.spyOn(NodeHttpServer, "listen").mockImplementation(async (port: number): Promise<NodeHttpServer> => {
    const server: NodeHttpServer = await listen(port);
    servers.push(server);
    afterwards();

    return server;
  });

  return servers;
}

/** Sends the text of a request as it stands, with the name of the server in place of each `@`. */
async function sendRaw(server: RunningServer, request: string): Promise<string> {
  const { host, hostname, port }: URL = new URL(server.address);
  const socket: Socket = connect(Number(port), hostname);
  socket.write(request.replaceAll("@", host));

  return text(socket);
}
