import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { lockElsewhere } from "../database/write-lock.test-helper";
import { disclosureOf } from "../disclosure";
import { HistoryRefusalError, HistoryUnavailableError } from "../sessions";
import { emptyStore, namedContentsOf, Row, rowsOf, Store, storeIn } from "../sessions/history.test-helper";
import { savingService } from "../sessions/session-service.test-helper";
import { Clock } from "../transcripts";
import { agentFileContent } from "../transcripts/agents/agent-file.test-helper";
import { everythingIsDone } from "../transcripts/following/made-up-clock.test-helper";
import {
  AGENT_ID,
  agentPromptRow,
  callRow,
  customTitleRow,
  MadeUpRow,
  promptRow,
  rowLine,
  SESSION_ID,
  writtenByAgent,
} from "../transcripts/rows/row-builders.test-helper";
import { transcriptsOnDisk } from "../transcripts/transcripts-on-disk.test-helper";
import { IngestionService } from "./ingestion-service";
import { IngestionStatus } from "./status/ingestion-status";

const MAIN = `bakery/${SESSION_ID}.jsonl`;
const GARDEN = "garden/session-2.jsonl";
const AGENT = `bakery/${SESSION_ID}/subagents/agent-${AGENT_ID}.jsonl`;
const SMALL_FILE = `bakery/${SESSION_ID}/subagents/agent-${AGENT_ID}.meta.json`;
const SWEEP_PAUSE = 30_000;
const FIRST_PAUSE = 5000;
const LONGEST_WAIT = 60_000;
// One more than a section should hold, so that a step of the follower is saved in two parts.
const ROWS_OF_TWO_PARTS = 25_001;

type Moment = (ingestion: Ingestion) => Promise<void>;

test("a folder is read, read on after a restart and as it grows, and read anew when a file is replaced", async (): Promise<void> => {
  const root: string = madeUpFolder();
  const store: Store = emptyStore();
  const first = new Ingestion(root, store);
  await first.runUntilCaughtUp();
  await first.stop();

  const second = new Ingestion(root, store);
  await second.runUntilCaughtUp();
  const savedAfterTheRestart: string[][] = [...second.saved];
  appendFileSync(join(root, MAIN), callOfItsOwn(9));
  await second.sweep();
  const grown: unknown = namedContentsOf(store);
  const wholeWhenGrown: unknown = await wholeHistoryOf(root);
  writeFileSync(join(root, MAIN), callOfItsOwn(10));
  await second.sweep();
  await second.stop();

  expect(first.saved).toHaveLength(4);
  // The small files come again at every start, and nothing else does.
  expect(savedAfterTheRestart).toEqual([[SESSION_ID]]);
  expect(grown).toEqual(wholeWhenGrown);
  expect(rowsOf(store.database, "transcript_file")).toContainEqual(
    expect.objectContaining({ path: MAIN, read_rows: 1 }),
  );
  expect(rowsOf(store.database, "api_call")).toHaveLength(5);
});

test("a transcript that the tables refuse is set aside, and read from its stored place once they take it", async (): Promise<void> => {
  const root: string = madeUpFolder();
  const store: Store = emptyStore();
  const first = new Ingestion(root, store);
  await first.runUntilCaughtUp();
  store.database.exec("CREATE UNIQUE INDEX one_of_each_title ON session_title (title)");
  appendFileSync(join(root, GARDEN), rowLines(customTitleRow({ sessionId: "session-2", customTitle: "Rolls" })));
  await first.sweep();
  appendFileSync(join(root, GARDEN), rowLines(customTitleRow({ sessionId: "session-2", customTitle: "Seeds" })));
  appendFileSync(join(root, MAIN), callOfItsOwn(9));
  await first.sweep();
  const status: IngestionStatus = first.service.status();
  await first.stop();

  store.database.exec("DROP INDEX one_of_each_title");
  const second = new Ingestion(root, store);
  await second.runUntilCaughtUp();
  await second.stop();

  expect(status).toMatchObject({
    activity: { name: "following" },
    filesSetAside: [
      {
        path: GARDEN,
        sessionId: "session-2",
        // The number is that of a broken unique index.
        failure: {
          errorClass: "HistoryRefusalError",
          code: "2067",
          message: "The history refuses what was to be saved: constraint failed.",
        },
      },
    ],
  });
  expect(namedContentsOf(store)).toEqual(await wholeHistoryOf(root));
});

test("a turn with an absurd number before a rewind holds up neither its own file nor another one", async (): Promise<void> => {
  const root: string = madeUpFolder();
  const store: Store = emptyStore();
  const absurd: MadeUpRow = { turnPosition: { turnIndex: Number.MAX_SAFE_INTEGER, promptIndex: 1 } };
  writeTranscripts(root, {
    [MAIN]: rowLines(promptRow({ uuid: "row 1", ...absurd }), promptRow({ uuid: "row 2" })) + callOfItsOwn(3),
  });
  const ingestion = new Ingestion(root, store);
  await ingestion.runUntilCaughtUp();
  appendFileSync(join(root, MAIN), callOfItsOwn(7));
  appendFileSync(join(root, GARDEN), rowLines(customTitleRow({ sessionId: "session-2", customTitle: "Seeds" })));

  await ingestion.sweep();

  const status: IngestionStatus = ingestion.service.status();
  await ingestion.stop();
  expect(status).toMatchObject({ activity: { name: "following" }, filesSetAside: [] });
  expect(rowsOf(store.database, "turn")).toContainEqual(
    expect.objectContaining({ prompt_row_uuid: "row 2", turn_index: 1 }),
  );
  expect(rowsOf(store.database, "api_call").map(({ message_id: id }: Row): unknown => id)).toEqual(
    expect.arrayContaining(["message 3", "message 7"]),
  );
  expect(rowsOf(store.database, "session_title")).toContainEqual(expect.objectContaining({ title: "Seeds" }));
  expect(rowsOf(store.database, "reading_problem")).toEqual([
    expect.objectContaining({ kind: "unreadableRow", name: "user", row_count: 1 }),
  ]);
});

test("a locked database pauses the reading, which loses nothing", async (): Promise<void> => {
  const root: string = madeUpFolder();
  const store: Store = emptyStore();
  const letGo: () => void = lockElsewhere(store.database);
  const ingestion = new Ingestion(root, store);

  await ingestion.runUntil(FIRST_PAUSE);
  const status: IngestionStatus = ingestion.service.status();
  const savedMeanwhile: number = rowsOf(store.database, "session").length;
  letGo();
  await ingestion.pass(FIRST_PAUSE);
  await ingestion.stop();

  expect(status).toMatchObject({
    activity: { name: "paused", failure: { message: "The history cannot be reached: database is locked." } },
    filesSetAside: [],
  });
  expect(savedMeanwhile).toBe(0);
  expect(namedContentsOf(store)).toEqual(await wholeHistoryOf(root));
});

test.each<[string, Moment]>([
  [
    "while it reads",
    async (ingestion: Ingestion): Promise<void> => {
      ingestion.onSaved = (): void => ingestion.service.stop();
      await ingestion.runUntilCaughtUp();
    },
  ],
  [
    "while it follows",
    async (ingestion: Ingestion): Promise<void> => {
      await ingestion.runUntilCaughtUp();
      await ingestion.stop();
    },
  ],
  [
    "in a pause",
    async (ingestion: Ingestion): Promise<void> => {
      const letGo: () => void = lockElsewhere(ingestion.store.database);
      await ingestion.runUntil(FIRST_PAUSE);
      await ingestion.stop();
      letGo();
    },
  ],
])("a reading that is stopped %s is complete after a restart", async (_case: string, stop: Moment): Promise<void> => {
  const root: string = madeUpFolder();
  const store: Store = emptyStore();
  const stopped = new Ingestion(root, store);
  await stop(stopped);
  const statusOfTheStopped: IngestionStatus = stopped.service.status();

  const restarted = new Ingestion(root, store);
  await restarted.runUntilCaughtUp();
  await restarted.stop();

  expect(statusOfTheStopped.activity).toEqual({ name: "stopped" });
  expect(stopped.waitingTimers).toBe(0);
  expect(namedContentsOf(store)).toEqual(await wholeHistoryOf(root));
});

describe("a reading that is stopped between two parts of a step", async (): Promise<void> => {
  // Reading a full part takes seconds on a busy machine. It is done here, because only a test has a time limit. When it
  // fails, the test says so, because an error here would name no test.
  const reading: Promise<InterruptedReading> = readingStoppedBetweenParts();
  await Promise.allSettled([reading]);

  test("keeps the start of the file as its place and is complete after a restart", async (): Promise<void> => {
    const { offsets, history, whole }: InterruptedReading = await reading;

    expect(offsets).toEqual([0]);
    expect(history).toEqual(whole);
  });
});

interface InterruptedReading {
  offsets: unknown[];
  history: unknown;
  whole: unknown;
}

interface Timer {
  milliseconds: number;
  ring: () => void;
}

/** An ingestion of files on the disk into a real database, on a clock whose timers ring only when a test says so. */
class Ingestion {
  readonly store: Store;
  readonly service: IngestionService;
  readonly saved: string[][] = [];
  onSaved: () => void = (): void => undefined;
  private readonly timers = new Set<Timer>();
  private run: Promise<void> = Promise.resolve();
  private hasEnded = true;
  private onTimer: (milliseconds: number) => void = (): void => undefined;

  constructor(root: string, store: Store) {
    this.store = store;
    const clock: Clock = {
      after: (milliseconds: number, ring: () => void): (() => void) => this.after(milliseconds, ring),
      giveWay: (): Promise<void> =>
        new Promise((resolve: () => void): void => {
          setImmediate(resolve);
        }),
      now: (): Date => new Date(1000),
    };
    this.service = new IngestionService({
      history: savingService(store.repository),
      files: transcriptsOnDisk(root),
      clock,
      discloseError: disclosureOf([HistoryRefusalError, HistoryUnavailableError]),
      onSessionsChanged: (sessionIds: string[]): void => {
        this.saved.push(sessionIds);
        this.onSaved();
      },
      onStatusChanged: (): void => undefined,
    });
  }

  get waitingTimers(): number {
    return this.timers.size;
  }

  /**
   * Runs until a timer of this length is set, by which the ingestion shows what it waits for, or until it ends.
   *
   * @throws if it waits for something else.
   */
  async runUntil(milliseconds: number): Promise<void> {
    const timerIsSet: Promise<void> = this.nextTimer(milliseconds);
    this.hasEnded = false;
    this.run = this.service.run().finally((): void => {
      this.hasEnded = true;
    });
    await inTime(Promise.race([timerIsSet, this.run]));
  }

  /** Runs until the pause before the next sweep begins, which is when everything is read. */
  runUntilCaughtUp(): Promise<void> {
    return this.runUntil(SWEEP_PAUSE);
  }

  /** Lets a timer of this length ring and waits until everything is read. */
  async pass(milliseconds: number): Promise<void> {
    const caughtUp: Promise<void> = this.nextTimer(SWEEP_PAUSE);
    for (const timer of [...this.timers]) {
      if (timer.milliseconds === milliseconds) {
        this.timers.delete(timer);
        timer.ring();
      }
    }
    await inTime(caughtUp);
  }

  sweep(): Promise<void> {
    return this.pass(SWEEP_PAUSE);
  }

  /**
   * Stops an ingestion that waits, which has nothing to read any more and therefore ends at once.
   *
   * @throws if its run does not end.
   */
  async stop(): Promise<void> {
    this.service.stop();
    await everythingIsDone();
    if (!this.hasEnded) {
      throw new Error("The run of the ingestion did not end.");
    }
    await this.run;
  }

  private after(milliseconds: number, ring: () => void): () => void {
    const timer: Timer = { milliseconds, ring };
    this.timers.add(timer);
    this.onTimer(milliseconds);

    return (): void => {
      this.timers.delete(timer);
    };
  }

  private nextTimer(expected: number): Promise<void> {
    return new Promise((resolve: () => void, reject: (error: Error) => void): void => {
      this.onTimer = (milliseconds: number): void => {
        if (milliseconds === expected) {
          resolve();
        } else if (milliseconds >= FIRST_PAUSE) {
          reject(new Error(`The ingestion waits for ${milliseconds} milliseconds and not for ${expected}.`));
        }
      };
    });
  }
}

/** Writes a session with an agent and a second session into a folder of the running test. */
function madeUpFolder(): string {
  const root: string = temporaryFolder();
  writeTranscripts(root, {
    [MAIN]: rowLines(promptRow({ uuid: "row 1" }), customTitleRow({ customTitle: "Rolls" })) + callOfItsOwn(2),
    [AGENT]: rowLines(
      agentPromptRow({ uuid: "row 3" }),
      writtenByAgent(callRow({ row: { uuid: "row 4" }, message: { id: "message 4" } })),
    ),
    [SMALL_FILE]: agentFileContent(),
    [GARDEN]: rowLines(
      promptRow({ uuid: "row 5", sessionId: "session-2" }),
      callRow({ row: { uuid: "row 6", sessionId: "session-2" }, message: { id: "message 6" } }),
    ),
  });

  return root;
}

function writeTranscripts(root: string, files: Readonly<Record<string, string>>): void {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
}

function rowLines(...rows: MadeUpRow[]): string {
  return rows.map((row: MadeUpRow): string => `${rowLine(row)}\n`).join("");
}

function callOfItsOwn(number: number): string {
  return rowLines(callRow({ row: { uuid: `row ${number}` }, message: { id: `message ${number}` } }));
}

/** What a history holds that has read the folder once, as it is now, without a stop. */
async function wholeHistoryOf(root: string, store: Store = emptyStore()): Promise<unknown> {
  const ingestion = new Ingestion(root, store);
  await ingestion.runUntilCaughtUp();
  await ingestion.stop();

  return namedContentsOf(store);
}

/**
 * Waits for work, but not for ever: outside a test nothing else would end the waiting, and what was made would stay.
 *
 * @throws if the work takes longer than a busy machine explains.
 */
async function inTime(work: Promise<void>): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const limit: Promise<never> = new Promise((_resolve: unknown, reject: (error: Error) => void): void => {
    timer = setTimeout((): void => reject(new Error("The ingestion did not get there.")), LONGEST_WAIT);
  });
  try {
    await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

/** Makes its folder and its databases itself and removes them, because no test runs yet that could do so at its end. */
async function readingStoppedBetweenParts(): Promise<InterruptedReading> {
  const folder: string = mkdtempSync(join(tmpdir(), "claude-lens-test-"));
  const stores: Store[] = [];
  try {
    const [root = "", ...databases]: string[] = ["projects", "stopped", "whole"].map((name: string): string => {
      mkdirSync(join(folder, name));

      return join(folder, name);
    });
    writeTranscripts(root, { [MAIN]: callOfItsOwn(1) + "{}\n".repeat(ROWS_OF_TWO_PARTS) + callOfItsOwn(2) });
    for (const database of databases) {
      stores.push(storeIn(database));
    }
    const [stopped, whole]: Store[] = stores;
    if (stopped === undefined || whole === undefined) {
      throw new Error("Two databases are needed.");
    }

    const interrupted = new Ingestion(root, stopped);
    interrupted.onSaved = (): void => interrupted.service.stop();
    await interrupted.runUntilCaughtUp();
    const offsets: unknown[] = rowsOf(stopped.database, "transcript_file").map((row: Row): unknown => row.read_bytes);

    return { offsets, history: await wholeHistoryOf(root, stopped), whole: await wholeHistoryOf(root, whole) };
  } finally {
    for (const { database } of stores) {
      database.close();
    }
    rmSync(folder, { recursive: true });
  }
}
