import { expect, Mock, test, vi } from "vitest";

import { FiguresService, SeriesRequest } from "./figures-service";
import { CallPosition, CallRepository, CallSlice, Conversation } from "./ledger/call-repository";
import { RecordedCall } from "./ledger/recorded-call";
import { aRecordedCall, CATALOG } from "./ledger/recorded-call.test-helper";
import { SessionChange } from "./remembering/session-changes";
import { SessionFigures } from "./usage-counter";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

const NEVER: AbortSignal = new AbortController().signal;
const WHOLE_SESSION: SeriesRequest = { from: null, to: null, points: 1000 };
const BEFORE_THE_FIRST_CALL: SeriesRequest = { from: null, to: new Date(0), points: 1 };

type Ask = (service: FiguresService, signal: AbortSignal) => Promise<unknown>;

/** The calls of a conversation, which every session has, in the order of time. They are handed out two at a time. */
class MadeUpCalls implements CallRepository {
  readonly sliceOf: Mock<CallRepository["sliceOf"]>;
  calls: RecordedCall[];
  /**
   * How many conversations each session has. They share one key and so their calls, which makes very many calls cheap. A real
   * history never gives two conversations with one key. Should the service ever leave such doubles out, the tests that set
   * this fail.
   */
  conversations = 1;

  constructor(calls: RecordedCall[], callsInASlice: number = 2) {
    this.calls = calls;
    this.sliceOf = vi.fn((_agentKeys: readonly number[], after: CallPosition | null): CallSlice => {
      const start: number = after?.callKey ?? 0;
      const end: number = start + callsInASlice;

      return {
        parts: [{ agentKey: 1, calls: this.calls.slice(start, end) }],
        next: end < this.calls.length ? { agentKey: 1, time: 0, callKey: end } : null,
      };
    });
  }

  conversationsOf(): Conversation[] {
    return Array<Conversation>(this.conversations).fill({ agentKey: 1, agentId: null });
  }
}

test("the figures of a session cover the calls of every slice, each at its own price", async (): Promise<void> => {
  const calls = new MadeUpCalls([
    aRecordedCall(),
    aRecordedCall({ speed: "fast" }),
    aRecordedCall({ model: "claude-unknown-1" }),
  ]);

  const figures: SessionFigures = await serviceFor(calls).sumsOf("session-1", NEVER);

  expect(figures).toMatchObject({
    calls: 3,
    usage: { bite: 200, tokens: { uncachedInput: 300 }, callsWithoutPrice: 1 },
    missingPrices: [{ unknown: "model", calls: 1 }],
  });
  expect(figures.usage.costInDollars).toBeCloseTo((100 * 4 + 100 * 8) / 1_000_000, 12);
  expect(calls.sliceOf).toHaveBeenCalledTimes(2);
});

test("everything else gets its turn after each slice", async (): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall(), aRecordedCall(), aRecordedCall()]);
  const slicesBefore: number[] = [];
  const service: FiguresService = serviceFor(calls, (): Promise<void> => {
    slicesBefore.push(calls.sliceOf.mock.calls.length);

    return Promise.resolve();
  });

  await service.sumsOf("session-1", NEVER);

  expect(slicesBefore).toEqual([1, 2]);
});

test("the sums are remembered until something is saved for the session", async (): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall()]);
  const service: FiguresService = serviceFor(calls);
  await service.sumsOf("session-1", NEVER);

  calls.calls = [aRecordedCall(), aRecordedCall()];
  const remembered: SessionFigures = await service.sumsOf("session-1", NEVER);
  service.noteChanges([changeOf("session-0"), changeOf("session-1")]);
  const fresh: SessionFigures = await service.sumsOf("session-1", NEVER);

  expect([remembered.calls, fresh.calls]).toEqual([1, 2]);
});

test("sums during which something is saved are not remembered", async (): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall(), aRecordedCall(), aRecordedCall()]);
  const saveOnce: Mock<() => void> = vi.fn();
  const service: FiguresService = serviceFor(calls, (): Promise<void> => {
    saveOnce();

    return Promise.resolve();
  });
  saveOnce.mockImplementationOnce((): void => {
    // It is a call of the first slice, which the running computation has already read.
    calls.calls = [aRecordedCall({ webSearches: 7 }), ...calls.calls.slice(1)];
    service.noteChanges([changeOf("session-1")]);
  });

  const half: SessionFigures = await service.sumsOf("session-1", NEVER);
  const fresh: SessionFigures = await service.sumsOf("session-1", NEVER);

  expect([half.usage.webSearches, fresh.usage.webSearches]).toEqual([0, 7]);
});

test.each<[string, Ask]>([
  ["sums", (service: FiguresService, signal: AbortSignal): Promise<unknown> => service.sumsOf("session-1", signal)],
  [
    "a series",
    (service: FiguresService, signal: AbortSignal): Promise<unknown> =>
      service.seriesOf("session-1", WHOLE_SESSION, signal),
  ],
])("no further slice is read for %s that nobody waits for", async (_case: string, ask: Ask): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall(), aRecordedCall(), aRecordedCall()]);
  const page = new AbortController();
  const service: FiguresService = serviceFor(calls, async (): Promise<void> => {
    await Promise.resolve();
    page.abort(new Error("The page was closed."));
  });

  await expect(ask(service, page.signal)).rejects.toThrow("The page was closed.");
  await new Promise(setImmediate);

  expect(calls.sliceOf).toHaveBeenCalledTimes(1);
});

test("the calls of a session are read once for its sums and every series", async (): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall()]);
  const service: FiguresService = serviceFor(calls);

  await service.seriesOf("session-1", WHOLE_SESSION, NEVER);
  await service.seriesOf("session-1", { ...WHOLE_SESSION, points: 5 }, NEVER);
  await service.sumsOf("session-1", NEVER);

  expect(calls.sliceOf).toHaveBeenCalledTimes(1);
});

test("the sums of 500 sessions are remembered", async (): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall()]);
  // No ledger is remembered, so each sum that is worked out reads the calls.
  const service: FiguresService = serviceFor(calls, undefined, 0);
  for (let index = 1; index <= 501; index += 1) {
    await service.sumsOf(`session-${index}`, NEVER);
  }

  await service.sumsOf("session-2", NEVER);
  const readsBefore: number = calls.sliceOf.mock.calls.length;
  await service.sumsOf("session-1", NEVER);

  expect([readsBefore, calls.sliceOf.mock.calls.length]).toEqual([501, 502]);
});

test("ledgers of 500,000 calls together are remembered", async (): Promise<void> => {
  const calls = new MadeUpCalls(Array<RecordedCall>(1000).fill(aRecordedCall()), Infinity);
  calls.conversations = 500;
  const service: FiguresService = serviceFor(calls);
  await service.seriesOf("session-1", BEFORE_THE_FIRST_CALL, NEVER);
  await service.seriesOf("session-1", BEFORE_THE_FIRST_CALL, NEVER);
  const readsWhenFull: number = calls.sliceOf.mock.calls.length;

  // One call more pushes the full ledger out.
  calls.calls = [aRecordedCall()];
  calls.conversations = 1;
  await service.seriesOf("session-2", BEFORE_THE_FIRST_CALL, NEVER);
  await service.seriesOf("session-1", BEFORE_THE_FIRST_CALL, NEVER);

  expect([readsWhenFull, calls.sliceOf.mock.calls.length]).toEqual([1, 3]);
});

test("a ledger without calls takes the room of one call", async (): Promise<void> => {
  const calls = new MadeUpCalls([]);
  const service: FiguresService = serviceFor(calls, undefined, 1);

  for (const sessionId of ["session-1", "session-2", "session-1"]) {
    await service.seriesOf(sessionId, WHOLE_SESSION, NEVER);
  }

  expect(calls.sliceOf).toHaveBeenCalledTimes(3);
});

test("everything else gets its turn while very many calls are counted, and a page that leaves ends that", async (): Promise<void> => {
  const calls = new MadeUpCalls(Array<RecordedCall>(1000).fill(aRecordedCall()), Infinity);
  calls.conversations = 100;
  const page = new AbortController();
  const giveWay: Mock<() => Promise<void>> = vi.fn((): Promise<void> => Promise.resolve());
  const service: FiguresService = serviceFor(calls, giveWay);

  await service.seriesOf("session-1", WHOLE_SESSION, NEVER);
  const turns: number = giveWay.mock.calls.length;
  giveWay.mockImplementation((): Promise<void> => {
    page.abort(new Error("The page was closed."));

    return Promise.resolve();
  });

  // One turn comes after the only slice, and one after each 50,000 calls.
  expect(turns).toBe(3);
  await expect(service.seriesOf("session-1", WHOLE_SESSION, page.signal)).rejects.toThrow("The page was closed.");
  expect(giveWay).toHaveBeenCalledTimes(turns + 1);
});

test("a session without calls has an empty series, whatever is asked for", async (): Promise<void> => {
  const service: FiguresService = serviceFor(new MadeUpCalls([]));

  const series: SessionSeries = await service.seriesOf(
    "session-1",
    { from: new Date(1), to: new Date(2), points: 5 },
    NEVER,
  );

  expect(series).toEqual({
    axis: "time",
    from: null,
    to: null,
    bucketLengthInMilliseconds: null,
    doubtsBefore: { callsWithoutPrice: 0, callsInDoubt: 0 },
    buckets: [],
  });
});

test.each<[string, Partial<SeriesRequest>, [number, number], number]>([
  ["the first call to the last", {}, [1000, 5000], 3],
  ["the asked start to the last call", { from: new Date(2000) }, [2000, 5000], 2],
  ["the first call to the asked end", { to: new Date(3000) }, [1000, 3000], 2],
  ["both asked ends", { from: new Date(0), to: new Date(9000) }, [0, 9000], 3],
  ["a start after the last call, and has nothing", { from: new Date(6000) }, [6000, 6000], 0],
  ["an end before the first call, and has nothing", { to: new Date(500) }, [500, 500], 0],
])(
  "a series reaches from %s",
  async (
    _case: string,
    request: Partial<SeriesRequest>,
    [from, to]: [number, number],
    count: number,
  ): Promise<void> => {
    const calls = new MadeUpCalls(
      [1000, 3000, 5000].map((time: number): RecordedCall => aRecordedCall({ time: new Date(time) })),
    );

    const series: SessionSeries = await serviceFor(calls).seriesOf(
      "session-1",
      { ...WHOLE_SESSION, ...request },
      NEVER,
    );

    expect([series.from, series.to]).toEqual([new Date(from).toISOString(), new Date(to).toISOString()]);
    expect(series.buckets.map(({ calls: inBucket }: SeriesBucket): number => inBucket)).toEqual(Array(count).fill(1));
  },
);

test("the running total of a series counts the calls before it", async (): Promise<void> => {
  const calls = new MadeUpCalls(
    [1000, 3000, 5000].map((time: number): RecordedCall => aRecordedCall({ time: new Date(time) })),
  );

  const { buckets }: SessionSeries = await serviceFor(calls).seriesOf(
    "session-1",
    { ...WHOLE_SESSION, from: new Date(3000) },
    NEVER,
  );

  expect(buckets).toMatchObject([{ bite: { runningTotal: 200 } }, { bite: { runningTotal: 300 } }]);
});

function serviceFor(
  calls: MadeUpCalls,
  giveWay: () => Promise<void> = (): Promise<void> => Promise.resolve(),
  callsRemembered?: number,
): FiguresService {
  return new FiguresService(calls, CATALOG, giveWay, callsRemembered);
}

function changeOf(sessionId: string): SessionChange {
  return { sessionId, agentIds: new Set([null]) };
}
