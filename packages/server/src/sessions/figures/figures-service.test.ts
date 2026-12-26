import { expect, Mock, test, vi } from "vitest";

import { FiguresService, SeriesRequest } from "./figures-service";
import { CallPosition, CallRepository, CallSlice, CallSpan } from "./ledger/call-repository";
import { RecordedCall } from "./ledger/recorded-call";
import { aRecordedCall, CATALOG } from "./ledger/recorded-call.test-helper";
import { SessionFigures } from "./usage-counter";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

const NEVER: AbortSignal = new AbortController().signal;
const WHOLE_SESSION: SeriesRequest = { from: null, to: null, points: 1000 };

type Ask = (service: FiguresService, signal: AbortSignal) => Promise<unknown>;

/** The calls of one session, handed out two at a time. */
class MadeUpCalls implements CallRepository {
  readonly sliceOf: Mock<CallRepository["sliceOf"]>;
  calls: RecordedCall[];

  constructor(calls: RecordedCall[]) {
    this.calls = calls;
    this.sliceOf = vi.fn((_sessionId: string, after: CallPosition | null, until: Date | null): CallSlice => {
      const start: number = after?.callKey ?? 0;
      const end: number = start + 2;
      const wanted: RecordedCall[] = this.calls.filter(({ time }: RecordedCall): boolean => time <= (until ?? time));

      return {
        calls: wanted.slice(start, end),
        next: end < wanted.length ? { agentKey: 1, time: 0, callKey: end } : null,
      };
    });
  }

  spanOf(): CallSpan | null {
    const times: Date[] = this.calls
      .map(({ time }: RecordedCall): Date => time)
      .sort((one: Date, other: Date): number => +one - +other);
    const [first, last]: (Date | undefined)[] = [times.at(0), times.at(-1)];

    return first === undefined || last === undefined ? null : { first, last };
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
  expect(calls.sliceOf.mock.calls.map(([sessionId]: unknown[]): unknown => sessionId)).toEqual([
    "session-1",
    "session-1",
  ]);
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
  service.noteChange(["session-0", "session-1"]);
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
    service.noteChange(["session-1"]);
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

test("a series is worked out anew each time, because it is not remembered", async (): Promise<void> => {
  const calls = new MadeUpCalls([aRecordedCall()]);
  const service: FiguresService = serviceFor(calls);

  await service.seriesOf("session-1", WHOLE_SESSION, NEVER);
  await service.seriesOf("session-1", WHOLE_SESSION, NEVER);

  expect(calls.sliceOf).toHaveBeenCalledTimes(2);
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
      [1000, 5000, 3000].map((time: number): RecordedCall => aRecordedCall({ time: new Date(time) })),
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
): FiguresService {
  return new FiguresService(calls, CATALOG, giveWay);
}
