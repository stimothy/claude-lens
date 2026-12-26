import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { connect, Socket } from "node:net";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, MockInstance, onTestFinished, test, vi } from "vitest";

import { temporaryFolder } from "./configuration/temporary-folder.test-helper";
import {
  DatabaseNewerThanCodeError,
  LockFileReadOnlyError,
  MigrationError,
  ServerAlreadyRunningError,
  ServerLock,
} from "./database";
import { migrate } from "./database/migrate";
import { MIGRATIONS } from "./database/migrations";
import { NodeHttpServer } from "./http-server";
import { builtWebApp } from "./http-server/web-app/built-web-app.test-helper";
import { IngestionService } from "./ingestion";
import { Program } from "./node-program";
import { RunOptions, runServer } from "./run-server";
import { watchTheProcess } from "./silent-process.test-helper";
import { until } from "./started-server.test-helper";

// No test waits this long: one that did would run into its time limit.
const ENDLESS_IN_MILLISECONDS = 60_000;
const PORT_OF_THE_TOOL = 25367;
const STOP: RequestInit = { method: "POST", headers: { "Content-Type": "application/json" } };

let expectSilence: () => void;

/** Stands in for the process, and keeps what the server tells the person who started it. */
class MadeUpProgram implements Program {
  readonly exits: number[] = [];
  readonly reported: unknown[] = [];
  readonly said: string[] = [];
  readonly warned: string[] = [];
  /** What its clock shows, in milliseconds. It stands still unless a test moves it. */
  time = 7000;
  private readonly listening: PromiseWithResolvers<string> = Promise.withResolvers<string>();
  private signalListener: () => void = (): void => undefined;
  /** Stands in for an error that nothing in the program catches. */
  uncaught: (error: unknown) => void = (): void => undefined;

  /** Gives the address that the server tells once it listens. */
  async address(): Promise<string> {
    return /http:\S+/.exec(await this.listening.promise)?.[0] ?? "";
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

  report(error: unknown): void {
    this.reported.push(error);
  }

  say(message: string): void {
    this.said.push(message);
    if (message.includes("http:")) {
      this.listening.resolve(message);
    }
  }

  signal(): void {
    this.signalListener();
  }

  takeOver(onUncaught: (error: unknown) => void): void {
    this.uncaught = onUncaught;
  }

  warn(message: string): void {
    this.warned.push(message);
  }
}

// A mistake in the code could make a server of a test take the port at which a person uses the tool.
beforeEach((): void => {
  expectSilence = watchTheProcess();
  const listen: typeof NodeHttpServer.listen = NodeHttpServer.listen.bind(NodeHttpServer);
  vi.spyOn(NodeHttpServer, "listen").mockImplementation((port: number): Promise<NodeHttpServer> => {
    if (port === PORT_OF_THE_TOOL) {
      throw new Error("A test never listens on the port of the tool.");
    }

    return listen(port);
  });
});

// A made-up program keeps what the server writes, so nothing may reach the process that runs the tests.
afterEach((): void => {
  expectSilence();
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

test("all that the server says of its start is written before it can answer a second time", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const written: PromiseWithResolvers<string[]> = Promise.withResolvers<string[]>();
  const http: NodeHttpServer = await NodeHttpServer.listen(0);
  const answerWith: NodeHttpServer["answerWith"] = http.answerWith.bind(http);
  vi.spyOn(NodeHttpServer, "listen").mockResolvedValue(http);
  vi.spyOn(http, "answerWith").mockImplementation((...application: Parameters<typeof answerWith>): void => {
    // Comes before anything that arrives from the network from now on.
    setImmediate((): void => written.resolve([...program.said, ...program.warned]));
    answerWith(...application);
  });

  const run: Promise<void> = runServer(homeFolderWithSettings('{ "prot": 1 }'), optionsWith(program));
  const lines: string[] = await written.promise;
  program.signal();
  await run;

  expect(lines).toEqual([expect.stringContaining("claude-lens listens on"), expect.stringContaining('"prot"')]);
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

test("a server that changes the tables of the history says first where the copy from before is", async (): Promise<void> => {
  const homeFolder: string = homeFolderWithOldHistory();
  const program = new MadeUpProgram();

  const run: Promise<void> = runServer(homeFolder, optionsWith(program));
  const address: string = await program.address();
  program.signal();
  await run;

  const copies: string[] = readdirSync(join(homeFolder, ".claude-lens", "backups"));
  expect(copies).toEqual([expect.stringMatching(/^history-at-version-1-20\d\d-.*Z\.db$/)]);
  expect(program.said).toEqual([
    "claude-lens has brought its history up to date, and keeps a copy from before in " +
      join(homeFolder, ".claude-lens", "backups", String(copies[0])),
    `claude-lens listens on ${address}`,
  ]);
  expect(program.warned).toEqual([]);
  expect(program.reported).toEqual([]);
});

test("a start that cannot copy the history ends in words that quote no path, and changes nothing", async (): Promise<void> => {
  const homeFolder: string = homeFolderWithOldHistory();
  writeFileSync(join(homeFolder, ".claude-lens", "backups"), "a file of the user");
  const databaseBefore: Buffer = readFileSync(join(homeFolder, ".claude-lens", "history.db"));
  const program = new MadeUpProgram();

  await runServer(homeFolder, optionsWith(program));

  expect(program.said).toEqual([]);
  expect(program.warned).toEqual([
    expect.stringMatching(
      /^claude-lens cannot start\. The history has to be copied before .*\nCaused by Error \(code EEXIST\): <withheld>\n {4}at /,
    ),
  ]);
  expect(program.warned.join("")).not.toContain(homeFolder);
  expect(program.reported).toEqual([]);
  expect(program.exits).toEqual([1]);
  expect(readFileSync(join(homeFolder, ".claude-lens", "history.db")).equals(databaseBefore)).toBe(true);
  await expectLockToBeFree(homeFolder);
});

test("copies of the history that cannot be removed are reported, and the server goes on", async (): Promise<void> => {
  const homeFolder: string = temporaryFolder();
  const backups: string = join(homeFolder, ".claude-lens", "backups");
  mkdirSync(backups, { recursive: true });
  // Nobody can tell what lies in it. The user of the tests has to be an ordinary one for that.
  chmodSync(backups, 0o000);
  onTestFinished((): void => chmodSync(backups, 0o700));
  const program = new MadeUpProgram();

  const run: Promise<void> = runServer(homeFolder, optionsWith(program));
  const answer: Response = await fetch(`${await program.address()}/api/health`);
  program.signal();
  await run;

  expect(answer.status).toBe(200);
  expect(program.reported).toEqual([expect.objectContaining({ name: "BackupNotRemovedError" })]);
  expect(program.warned).toEqual([]);
  expect(program.exits).toEqual([0]);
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

test("a migration that fails is told with its causes, which are closed", async (): Promise<void> => {
  const error = new MigrationError("The database stays as it was.", { cause: new TypeError("SECRET") });
  vi.spyOn(ServerLock, "take").mockRejectedValue(error);
  const program = new MadeUpProgram();

  await runServer(temporaryFolder(), optionsWith(program));

  expect(program.warned).toEqual([
    expect.stringMatching(
      /^claude-lens cannot start\. The database stays as it was\.\nCaused by TypeError: <withheld>\n {4}at /,
    ),
  ]);
  expect(program.warned.join("")).not.toContain("SECRET");
});

test("a failure that nobody foresaw is told without what it says", async (): Promise<void> => {
  vi.spyOn(NodeHttpServer, "listen").mockRejectedValue(new Error("SECRET"));
  const program = new MadeUpProgram();

  await runServer(temporaryFolder(), optionsWith(program));

  expect(program.warned).toEqual([expect.stringMatching(/^claude-lens cannot start\.\nError: <withheld>\n {4}at /)]);
  expect(program.warned.join("")).not.toContain("SECRET");
  expect(program.exits).toEqual([1]);
});

test("a stop that fails is told and is no success", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), optionsWith(program));
  await program.address();
  vi.spyOn(ServerLock.prototype, "release").mockImplementation((): void => {
    throw new Error("SECRET");
  });

  program.signal();
  await run;

  expect(program.warned).toEqual([
    expect.stringMatching(/^claude-lens ends because something went wrong\.\nError: <withheld>\n {4}at /),
  ]);
  expect(program.warned.join("")).not.toContain("SECRET");
  expect(program.exits).toEqual([1]);
});

test("an error that nothing catches is told in its closed form and ends the program at once", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const run: Promise<void> = runServer(temporaryFolder(), optionsWith(program));
  await program.address();

  program.uncaught(new RangeError("SECRET"));
  const exitsAtOnce: number[] = [...program.exits];
  program.signal();
  await run;

  expect(exitsAtOnce).toEqual([1]);
  expect(program.warned).toEqual([
    expect.stringMatching(/^claude-lens ends because something went wrong\.\nRangeError: <withheld>\n {4}at /),
  ]);
  expect(program.warned.join("")).not.toContain("SECRET");
});

test("the program is taken over before anything else happens", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const takeOver: MockInstance<Program["takeOver"]> = vi.spyOn(program, "takeOver");
  const others: MockInstance[] = [vi.spyOn(program, "onSignal"), vi.spyOn(ServerLock, "take")];

  const run: Promise<void> = runServer(temporaryFolder(), optionsWith(program));
  await program.address();
  program.signal();
  await run;

  expect(takeOver).toHaveBeenCalledOnce();
  for (const other of others) {
    expect(takeOver).toHaveBeenCalledBefore(other);
  }
});

test.each<[string, number]>([
  ["while the server runs", 1],
  ["while the server starts", 0],
])(
  "a reading that ends by a mistake %s stops the server in order, and that is no success",
  async (_case: string, turnsBefore: number): Promise<void> => {
    const homeFolder: string = temporaryFolder();
    const program = new MadeUpProgram();
    vi.spyOn(IngestionService.prototype, "run").mockImplementation(async (): Promise<void> => {
      for (let turn = 0; turn < turnsBefore; turn += 1) {
        await program.address();
      }

      throw new TypeError("SECRET");
    });

    await runServer(homeFolder, optionsWith(program));

    expect(program.warned).toEqual([
      expect.stringMatching(/^claude-lens ends because something went wrong\.\nTypeError: <withheld>\n {4}at /),
    ]);
    expect(program.warned.join("")).not.toContain("SECRET");
    expect(program.exits).toEqual([1]);
    await expectLockToBeFree(homeFolder);
  },
);

test("an error of a route goes to the log of the program", async (): Promise<void> => {
  const program = new MadeUpProgram();
  const mistake = new TypeError("SECRET");
  vi.spyOn(IngestionService.prototype, "status").mockImplementation((): never => {
    throw mistake;
  });
  const run: Promise<void> = runServer(temporaryFolder(), optionsWith(program));

  const answer: Response = await fetch(`${await program.address()}/api/reading`);
  program.signal();
  await run;

  expect(answer.status).toBe(500);
  expect(program.reported).toEqual([mistake]);
  expect(program.warned).toEqual([]);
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
  await until((): boolean => program.exits.length > 0);

  expect(program.exits).toEqual([1]);
  expect(program.warned).toEqual(["claude-lens did not stop in time and was ended."]);
  socket.destroy();
  await run;
});

function optionsWith(program: Program): RunOptions {
  return { port: 0, program, webAppFolder: builtWebApp() };
}

/** Leaves the history of an older version of the tool, with which the next start has something to migrate. */
function homeFolderWithOldHistory(): string {
  const homeFolder: string = temporaryFolder();
  mkdirSync(join(homeFolder, ".claude-lens"));
  const database = new DatabaseSync(join(homeFolder, ".claude-lens", "history.db"));
  migrate(database, MIGRATIONS.slice(0, 1));
  database.close();

  return homeFolder;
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
