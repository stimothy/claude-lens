import { appendFileSync, chmodSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, Mock, MockInstance, onTestFinished, test, vi } from "vitest";

import { Configuration } from "./configuration";
import { ErrorReport } from "./disclosure";
import { NodeHttpServer } from "./http-server";
import { IngestionService } from "./ingestion";
import { EventHub } from "./live";
import { ServerClock } from "./server-clock.test-helper";
import { TranscriptSection } from "./sessions";
import { DatabaseSessionRepository } from "./sessions/database-session-repository";
import { watchTheProcess } from "./silent-process.test-helper";
import { RunningServer, startServer } from "./start-server";
import {
  configurationOfTheTest,
  expectLockToBeFree,
  filesThatAreClosed,
  haveSession,
  optionsOfTheTest,
  startUntilTheTestEnds,
  until,
} from "./started-server.test-helper";
import { callRow, MadeUpRow, promptRow, rowLine, SESSION_ID } from "./transcripts/rows/row-builders.test-helper";
import { ErrorAnswer, FollowingProblem, ReadingState, SessionDetails, SessionList } from "@claude-lens/contract";

// No test waits this long: a stop that waited for it would run into the time limit of the test.
const ENDLESS_GRACE_IN_MILLISECONDS = 60_000;

let clock: ServerClock;
let expectSilence: () => void;

interface Runs {
  run: (this: IngestionService) => Promise<void>;
}

interface Saves {
  save: (this: DatabaseSessionRepository, section: TranscriptSection) => void;
}

interface Stops {
  stop: (this: NodeHttpServer, grace: number) => Promise<void>;
}

interface IsToldToEnd {
  close: (this: EventHub) => void;
}

interface IsToldToStop {
  stop: (this: IngestionService) => void;
}

/** Keeps the events that a page gets. */
class Page {
  text = "";
  hasEnded = false;
  private readonly controller = new AbortController();

  /** Listens to a server, and leaves when the test ends. */
  static async listenTo({ address }: RunningServer): Promise<Page> {
    const page = new Page();
    const answer: Response = await fetch(`${address}/api/events`, { signal: page.controller.signal });
    expect([answer.status, answer.headers.get("content-type"), answer.headers.get("cache-control")]).toEqual([
      200,
      "text/event-stream",
      "no-store",
    ]);
    void page.read(answer.body as ReadableStream<Uint8Array>);
    onTestFinished((): void => page.leave());

    return page;
  }

  leave(): void {
    this.controller.abort();
  }

  private async read(body: ReadableStream<Uint8Array>): Promise<void> {
    const decoder = new TextDecoder();
    try {
      for await (const part of body as unknown as AsyncIterable<Uint8Array>) {
        this.text += decoder.decode(part, { stream: true });
      }
    } catch {
      // The page has left.
      return;
    }
    this.hasEnded = true;
  }
}

beforeEach((): void => {
  clock = ServerClock.inPlaceOfTheSystemClock();
  expectSilence = watchTheProcess();
});

afterEach((): void => {
  expectSilence();
  vi.restoreAllMocks();
});

test("a session is read while the server runs, and an open page hears of it and asks for the new figures", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveTranscript(configuration, promptRow(), callRow());
  const server: RunningServer = await startUntilTheTestEnds(configuration);
  await untilTheReadingFollows(server);
  const page: Page = await Page.listenTo(server);
  // The figures of this answer are remembered, so the next one shows whether the saving has dropped them.
  const before: SessionDetails = await detailsFrom(server);

  appendTo(configuration, callRow({ row: { uuid: "row 2" }, message: { id: "message 2" } }));
  await untilHeard(page, `event: sessions\ndata: {"sessionIds":["${SESSION_ID}"]}\n\n`);
  const after: SessionDetails = await detailsFrom(server);

  expect([before.calls, after.calls]).toEqual([1, 2]);
  expect([before.isIncomplete, after.isIncomplete]).toEqual([false, false]);
});

test("a server without the folder of the transcripts tells so, and finds the folder and what is in it without a restart", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const server: RunningServer = await startUntilTheTestEnds(configuration);
  await untilTheReadingFollows(server);
  const { problems, ...whileItIsMissing }: ReadingState = await readingOf(server);
  const page: Page = await Page.listenTo(server);

  haveTranscript(configuration, promptRow());
  await untilHeard(page, `event: sessions\ndata: {"sessionIds":["${SESSION_ID}"]}\n\n`);
  await untilHeard(page, "event: reading\ndata: {}\n\n");

  expect(whileItIsMissing).toEqual({
    activity: "following",
    pausedBy: null,
    transcriptsFolder: "missing",
    filesSetAside: { items: [], total: 0 },
    agentFileProblems: { items: [], total: 0 },
    noticeFailure: null,
  });
  // A platform that is never watched says so without a code, whether the folder is there or not.
  expect(problems.items.filter(({ code }: FollowingProblem): boolean => code !== null)).toEqual([]);
  expect((await readingOf(server)).transcriptsFolder).toBe("present");
  expect((await sessionsOf(server)).sessions).toMatchObject([{ id: SESSION_ID }]);
});

test("a session whose transcript cannot be opened is marked until it can, and the page hears of both", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveSession(configuration, SESSION_ID, { running: false });
  haveTranscript(configuration, promptRow());
  chmodSync(transcriptOf(configuration), 0);
  const server: RunningServer = await startUntilTheTestEnds(configuration);
  await untilTheReadingFollows(server);
  const whileItIsClosed: [boolean | undefined, boolean, ReadingState] = [
    (await sessionsOf(server)).sessions[0]?.isIncomplete,
    (await detailsFrom(server)).isIncomplete,
    await readingOf(server),
  ];
  const page: Page = await Page.listenTo(server);

  chmodSync(transcriptOf(configuration), 0o600);
  await untilHeard(page, `event: sessions\ndata: {"sessionIds":["${SESSION_ID}"]}\n\n`);
  await untilHeard(page, "event: reading\ndata: {}\n\n");

  expect(whileItIsClosed).toMatchObject([
    true,
    true,
    {
      problems: {
        items: expect.arrayContaining([
          { kind: "unreadableFile", code: "EACCES", sessionId: SESSION_ID, since: expect.any(String) as unknown },
        ]) as unknown,
      },
    },
  ]);
  expect((await detailsFrom(server)).isIncomplete).toBe(false);
  expect((await readingOf(server)).problems.items).not.toContainEqual(
    expect.objectContaining({ kind: "unreadableFile" }),
  );
});

test("an open page hears that a session starts to run", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const server: RunningServer = await startUntilTheTestEnds(configuration);
  const page: Page = await Page.listenTo(server);

  haveMarker(configuration);
  await untilHeard(page, "event: running\ndata: {}\n\n");

  expect(page.text).toContain("event: running");
});

test("a page that was told of a session that ran only between two looks hears that this has changed", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveSession(configuration, SESSION_ID, { running: false });
  const server: RunningServer = await startUntilTheTestEnds(configuration);
  const page: Page = await Page.listenTo(server);

  haveMarker(configuration);
  const whileItRan: SessionDetails = await detailsFrom(server);
  rmSync(markerIn(configuration));
  await untilHeard(page, "event: running\ndata: {}\n\n");

  expect(whileItRan.running).toBe("running");
  expect((await detailsFrom(server)).running).toBe("notRunning");
});

test("a stream ends at a stop, however long requests may take", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const server: RunningServer = await startServer(configuration, optionsOfTheTest());
  const pages: Page[] = [await Page.listenTo(server), await Page.listenTo(server)];

  await server.stop(ENDLESS_GRACE_IN_MILLISECONDS);
  await until((): boolean => pages.every(({ hasEnded }: Page): boolean => hasEnded));

  expect(clock.waitingTimers).toBe(0);
  await expectLockToBeFree(configuration);
});

test("a hundred pages can listen, one more is refused, and those that leave make room", async (): Promise<void> => {
  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest());
  const pages: Page[] = [];
  for (let count = 0; count < 100; count += 1) {
    pages.push(await Page.listenTo(server));
  }

  const heads: Response = await fetch(`${server.address}/api/events`, { method: "HEAD" });
  const refused: Response = await fetch(`${server.address}/api/events`);
  pages.forEach((page: Page): void => page.leave());

  expect(heads.status).toBe(200);
  expect([refused.status, (await refused.json()) as ErrorAnswer]).toEqual([503, { error: "too-many-streams" }]);
  await until(async (): Promise<boolean> => {
    const answer: Response = await fetch(`${server.address}/api/events`);
    await answer.body?.cancel();

    return answer.status === 200;
  });
});

test("a mistake in a stream is reported once, and nobody else writes it to the console", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const report: Mock<ErrorReport> = vi.fn();
  const server: RunningServer = await startUntilTheTestEnds(configuration, { report });
  await untilTheReadingFollows(server);
  const page: Page = await Page.listenTo(server);
  const mistake = new TypeError("SECRET");
  const encode: MockInstance = vi.spyOn(TextEncoder.prototype, "encode").mockImplementation((): never => {
    throw mistake;
  });

  haveMarker(configuration);
  await clock.passUntil((): boolean => page.hasEnded);
  encode.mockRestore();

  expect(report.mock.calls).toEqual([[mistake]]);
});

test("a stop tells the reading first, and closes the database only when that has ended", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const order: string[] = filesThatAreClosed();
  noteWhenItEnds(order);
  noteWhenItIsTold(order);
  const server: RunningServer = await startServer(configuration, optionsOfTheTest());
  await untilTheReadingFollows(server);
  order.length = 0;

  await Promise.all([server.stop(), server.stop()]);

  expect(order).toEqual([
    "reading told",
    "streams told",
    "reading ended",
    "requests ended",
    expect.stringMatching(/history\.db$/),
    expect.stringMatching(/server\.lock$/),
  ]);
});

test("a stop waits for a reading that takes longer than the requests, and nothing is saved after it", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const order: string[] = filesThatAreClosed();
  const reading: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();
  vi.spyOn(IngestionService.prototype, "run").mockImplementation((): Promise<void> => reading.promise);
  const server: RunningServer = await startServer(configuration, optionsOfTheTest());
  noteWhenItEnds(order);
  order.length = 0;

  const stop: Promise<void> = server.stop();
  await until((): boolean => order.includes("requests ended"));
  await new Promise((resolve: (value: unknown) => void): void => void setImmediate(resolve));
  const whileItReads: string[] = [...order];
  reading.resolve(undefined);
  await stop;

  expect(whileItReads).toEqual(["requests ended"]);
  expect(order).toHaveLength(3);
});

test("a server that is stopped while it reads for the first time ends in order and goes on later", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  for (let count = 0; count < 20; count += 1) {
    haveTranscriptOf(
      configuration,
      `session-${count}`,
      promptRow({ uuid: `row ${count}`, sessionId: `session-${count}` }),
    );
  }
  const { hasBegun, sections }: Savings = savingsFromNowOn();
  const first: RunningServer = await startServer(configuration, optionsOfTheTest());
  await hasBegun;

  await first.stop();
  const sectionsOfTheFirst: number = sections();
  const second: RunningServer = await startUntilTheTestEnds(configuration);
  await untilTheReadingFollows(second);

  expect(sectionsOfTheFirst).toBeLessThan(20);
  expect((await sessionsOf(second)).sessions).toHaveLength(20);
  expect(sections()).toBe(20);
});

test("a stop during the start, after the reading has begun, ends that before the database closes", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const order: string[] = filesThatAreClosed();
  noteWhenItEnds(order);
  const { signal }: AbortController = new AbortController();
  const reason = new Error("The user has thought again.");
  vi.spyOn(signal, "throwIfAborted").mockImplementation((): void => {
    if (order.includes("reading begun")) {
      throw reason;
    }
  });

  await expect(startServer(configuration, { ...optionsOfTheTest(), signal })).rejects.toBe(reason);

  expect(order.slice(-4)).toEqual([
    "reading ended",
    expect.stringMatching(/history\.db$/),
    "requests ended",
    expect.stringMatching(/server\.lock$/),
  ]);
  await expectLockToBeFree(configuration);
});

test("a reading that ends by a mistake is told to the owner of the server, who can still stop it", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const mistake = new TypeError("SECRET");
  vi.spyOn(IngestionService.prototype, "run").mockRejectedValue(mistake);
  const onFailure: Mock<(error: unknown) => void> = vi.fn();

  const server: RunningServer = await startServer(configuration, { ...optionsOfTheTest(), onFailure });
  await until((): boolean => onFailure.mock.calls.length > 0);
  await server.stop();

  expect(onFailure.mock.calls).toEqual([[mistake]]);
  await expectLockToBeFree(configuration);
});

/** Counts the sections that are saved from now on. */
interface Savings {
  sections: () => number;
  /** Is fulfilled when the first one is saved. */
  hasBegun: Promise<undefined>;
}

function savingsFromNowOn(): Savings {
  let count = 0;
  const begin: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();
  const repository: Saves = DatabaseSessionRepository.prototype;
  const save: Saves["save"] = repository.save;
  vi.spyOn(DatabaseSessionRepository.prototype, "save").mockImplementation(function (
    this: DatabaseSessionRepository,
    section: TranscriptSection,
  ): void {
    save.call(this, section);
    count += 1;
    begin.resolve(undefined);
  });

  return { sections: (): number => count, hasBegun: begin.promise };
}

/** Adds to a list when the reading and when the requests of a server have ended. */
function noteWhenItEnds(order: string[]): void {
  const ingestion: Runs = IngestionService.prototype;
  const run: Runs["run"] = ingestion.run;
  vi.spyOn(IngestionService.prototype, "run").mockImplementation(async function (
    this: IngestionService,
  ): Promise<void> {
    order.push("reading begun");
    await run.call(this);
    order.push("reading ended");
  });
  const http: Stops = NodeHttpServer.prototype;
  const stop: Stops["stop"] = http.stop;
  vi.spyOn(NodeHttpServer.prototype, "stop").mockImplementation(async function (
    this: NodeHttpServer,
    grace: number,
  ): Promise<void> {
    await stop.call(this, grace);
    order.push("requests ended");
  });
}

/** Adds to a list when the reading is told to stop and when the streams are told to end. */
function noteWhenItIsTold(order: string[]): void {
  const ingestion: IsToldToStop = IngestionService.prototype;
  const stop: IsToldToStop["stop"] = ingestion.stop;
  vi.spyOn(IngestionService.prototype, "stop").mockImplementation(function (this: IngestionService): void {
    order.push("reading told");
    stop.call(this);
  });
  const events: IsToldToEnd = EventHub.prototype;
  const close: IsToldToEnd["close"] = events.close;
  vi.spyOn(EventHub.prototype, "close").mockImplementation(function (this: EventHub): void {
    order.push("streams told");
    close.call(this);
  });
}

function transcriptOf({ claudeFolder }: Configuration, sessionId: string = SESSION_ID): string {
  return join(claudeFolder, "projects", "bakery", `${sessionId}.jsonl`);
}

function haveTranscriptOf(configuration: Configuration, sessionId: string, ...rows: MadeUpRow[]): void {
  const file: string = transcriptOf(configuration, sessionId);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, linesOf(rows));
}

function haveTranscript(configuration: Configuration, ...rows: MadeUpRow[]): void {
  haveTranscriptOf(configuration, SESSION_ID, ...rows);
}

function appendTo(configuration: Configuration, ...rows: MadeUpRow[]): void {
  appendFileSync(transcriptOf(configuration), linesOf(rows));
}

function linesOf(rows: MadeUpRow[]): string {
  return rows.map((row: MadeUpRow): string => `${rowLine(row)}\n`).join("");
}

/** Has this very process run a session, because a marker counts only for a process that lives. */
function haveMarker(configuration: Configuration): void {
  const marker: string = markerIn(configuration);
  mkdirSync(dirname(marker), { recursive: true });
  writeFileSync(marker, JSON.stringify({ sessionId: SESSION_ID }));
}

function markerIn({ claudeFolder }: Configuration): string {
  return join(claudeFolder, "sessions", `${process.pid}.json`);
}

async function answerOf<Answer>({ address }: RunningServer, path: string): Promise<Answer> {
  return (await (await fetch(`${address}${path}`)).json()) as Answer;
}

function readingOf(server: RunningServer): Promise<ReadingState> {
  return answerOf<ReadingState>(server, "/api/reading");
}

function sessionsOf(server: RunningServer): Promise<SessionList> {
  return answerOf<SessionList>(server, "/api/sessions");
}

function detailsFrom(server: RunningServer): Promise<SessionDetails> {
  return answerOf<SessionDetails>(server, `/api/sessions/${SESSION_ID}`);
}

/** Waits until all is read that was there when the server started. */
async function untilTheReadingFollows(server: RunningServer): Promise<void> {
  await until(async (): Promise<boolean> => (await readingOf(server)).activity === "following");
}

/** Lets time pass on the clock of the server until a page has got an event. */
async function untilHeard(page: Page, event: string): Promise<void> {
  await clock.passUntil((): boolean => page.text.includes(event));
}
