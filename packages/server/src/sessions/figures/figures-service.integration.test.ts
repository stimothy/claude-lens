import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { ApiCall } from "../calls/api-call";
import { FactOwner } from "../fact-owner";
import { emptyStore, Store } from "../history.test-helper";
import { SessionService } from "../session-service";
import { aCall, AGENT, agentOf, aSection, aTitle, MAIN, mainOf, UNKNOWN } from "../transcript-section.test-helper";
import { FiguresService } from "./figures-service";
import { CallPosition, CallRepository, CallSlice, Conversation, ConversationPart } from "./ledger/call-repository";
import { DatabaseCallRepository } from "./ledger/database-call-repository";
import { CATALOG } from "./ledger/recorded-call.test-helper";
import { SessionFigures } from "./usage-counter";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

const NEVER: AbortSignal = new AbortController().signal;

test("what is saved through the service shows in the next sums", async (): Promise<void> => {
  const history = new History();
  history.saveCalls("a", "b");
  const before: number = await history.countCalls();

  history.saveCalls("c");

  expect([before, await history.countCalls()]).toEqual([2, 3]);
});

test("what is saved between two slices shows in the next sums, whatever the running ones have seen of it", async (): Promise<void> => {
  const history = new History();
  history.saveCalls("a", "b", "c");
  // The key of a call that is saved again stays, so that the running computation does not come to it a second time.
  history.whileOthersRun = (): void => history.saveCalls("a", "d", "e");

  const half: number = await history.countCalls();
  const whole: number = await history.countCalls();

  expect(half).toBeGreaterThanOrEqual(3);
  expect(whole).toBe(5);
});

test("a call that goes over to another agent between two slices is counted once in the next sums", async (): Promise<void> => {
  const history = new History();
  history.saveCallsOf(UNKNOWN, "a", "b", "c");
  history.whileOthersRun = (): void => history.saveCalls("a", "b", "c");

  await history.countCalls();

  expect(await history.countCalls()).toBe(3);
});

test("a call that goes over from the unknown agent leaves its calls and joins those of its agent, and no other conversation is read", async (): Promise<void> => {
  const history = new History();
  history.saveCallsOf(MAIN, "main-1", "main-2");
  history.saveCallsOf(AGENT, "baker-1");
  history.saveCallsOf(UNKNOWN, "in-doubt-1", "in-doubt-2");
  await history.countCallsOverTime();

  history.saveCallsOf(AGENT, "in-doubt-1");
  const calls: number = await history.countCallsOverTime();

  expect(calls).toBe(5);
  expect(history.takeReads().slice(-2)).toEqual(["2 of agent-1", "1 of <unknown>"]);
  expect(await history.countCalls()).toBe(5);
});

test("after a saving in one conversation, the calls of the others are not read again", async (): Promise<void> => {
  const history = new History();
  const helper: FactOwner = agentOf("session-1", "agent-2");
  history.saveCallsOf(MAIN, "main-1", "main-2");
  history.saveCallsOf(AGENT, "baker-1");
  await history.countCallsOverTime();
  history.takeReads();

  history.saveCallsOf(AGENT, "baker-2");
  const counts: number[] = [await history.countCalls(), await history.countCallsOverTime()];
  const readsForAKnownOne: string[] = history.takeReads();
  history.saveCallsOf(helper, "helper-1");
  counts.push(await history.countCallsOverTime(), await history.countCalls());

  expect(counts).toEqual([4, 4, 5, 5]);
  expect(readsForAKnownOne).toEqual(["2 of agent-1"]);
  expect(history.takeReads()).toEqual(["1 of agent-2"]);
});

test("a saving that names no conversation reads no call again", async (): Promise<void> => {
  const history = new History();
  history.saveCallsOf(MAIN, "main-1");
  await history.countCalls();
  history.takeReads();

  history.service.save(aSection({ titles: [aTitle()] }));
  const calls: number = await history.countCalls();

  expect(calls).toBe(1);
  expect(history.takeReads()).toEqual([]);
});

test("of a ledger that was being made during a saving, only the conversation that was saved is read again", async (): Promise<void> => {
  const history = new History();
  history.saveCallsOf(MAIN, "main-1", "main-2", "main-3");
  history.saveCallsOf(AGENT, "baker-1");
  // The first slice ends inside the main conversation, so the change is in what was read as well as in what was not.
  history.whileOthersRun = (): void => history.saveCallsOf(MAIN, "main-4");
  await history.countCallsOverTime();
  history.takeReads();

  const calls: number = await history.countCallsOverTime();

  expect(calls).toBe(5);
  expect(history.takeReads()).toEqual(["2 of main", "2 of main"]);
});

test("a session with more calls than may be remembered is answered rightly, and read again each time", async (): Promise<void> => {
  const history = new History({ callsRemembered: 3 });
  history.saveCallsOf(mainOf("session-2"), "other-1");
  history.saveCallsOf(MAIN, "main-1", "main-2", "main-3", "main-4");
  await history.countCallsOverTime("session-2");
  history.takeReads();

  const counts: number[] = [await history.countCallsOverTime(), await history.countCallsOverTime()];
  const reads: string[] = history.takeReads();
  await history.countCallsOverTime("session-2");

  expect(counts).toEqual([4, 4]);
  expect(reads).toEqual(["2 of main", "2 of main", "2 of main", "2 of main"]);
  // It has pushed out nothing that fits.
  expect(history.takeReads()).toEqual([]);
});

test("the ledger that nobody asked for the longest goes when a new one needs its room", async (): Promise<void> => {
  const history = new History({ callsRemembered: 3 });
  for (const sessionId of ["session-1", "session-2", "session-3"]) {
    history.saveCallsOf(mainOf(sessionId), `${sessionId}-1`);
    await history.countCallsOverTime(sessionId);
  }
  await history.countCallsOverTime("session-1");
  history.saveCallsOf(mainOf("session-4"), "session-4-1");
  await history.countCallsOverTime("session-4");
  history.takeReads();

  await history.countCallsOverTime("session-1");
  await history.countCallsOverTime("session-3");
  const readsOfTheOthers: string[] = history.takeReads();
  await history.countCallsOverTime("session-2");

  expect(readsOfTheOthers).toEqual([]);
  expect(history.takeReads()).toEqual(["1 of main"]);
});

/** A history whose calls are read two at a time, and to which a test can save in between. */
class History {
  readonly service: SessionService;
  /** Runs once, after the first slice. */
  whileOthersRun: () => void = (): void => undefined;
  private readonly figures: FiguresService;
  private readonly reads: string[] = [];

  constructor({ callsRemembered }: { callsRemembered?: number } = {}) {
    const { database, repository }: Store = emptyStore();
    const giveWay = (): Promise<void> => {
      const run: () => void = this.whileOthersRun;
      this.whileOthersRun = (): void => undefined;
      run();

      return Promise.resolve();
    };
    this.figures = new FiguresService(this.watched(database), CATALOG, giveWay, callsRemembered);
    this.service = new SessionService(repository, this.figures);
  }

  saveCalls(...names: string[]): void {
    this.saveCallsOf(MAIN, ...names);
  }

  saveCallsOf(owner: FactOwner, ...names: string[]): void {
    const calls: ApiCall[] = names.map((messageId: string): ApiCall => aCall({ owner, messageId, turn: null }));
    this.service.save(aSection({ sessionId: owner.sessionId, calls }));
  }

  async countCalls(): Promise<number> {
    const { calls }: SessionFigures = await this.figures.sumsOf("session-1", NEVER);

    return calls;
  }

  async countCallsOverTime(sessionId: string = "session-1"): Promise<number> {
    const { buckets }: SessionSeries = await this.figures.seriesOf(
      sessionId,
      { from: null, to: null, points: 9 },
      NEVER,
    );

    return buckets.reduce((total: number, { calls }: SeriesBucket): number => total + calls, 0);
  }

  /** Tells how many calls of which conversation were read since the last time, in the order in which they were read. */
  takeReads(): string[] {
    return this.reads.splice(0);
  }

  /** Finds calls in the database, and writes down of whom. */
  private watched(database: DatabaseSync): CallRepository {
    const calls = new DatabaseCallRepository(database, 2);
    const names = new Map<number, string>();

    return {
      conversationsOf: (sessionId: string): Conversation[] => {
        const conversations: Conversation[] = calls.conversationsOf(sessionId);
        conversations.forEach(({ agentKey, agentId }: Conversation): unknown => names.set(agentKey, agentId ?? "main"));

        return conversations;
      },
      sliceOf: (agentKeys: readonly number[], after: CallPosition | null): CallSlice => {
        const slice: CallSlice = calls.sliceOf(agentKeys, after);
        this.reads.push(
          ...slice.parts.map((part: ConversationPart): string => `${part.calls.length} of ${names.get(part.agentKey)}`),
        );

        return slice;
      },
    };
  }
}
