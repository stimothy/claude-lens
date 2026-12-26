import { expect, test } from "vitest";

import { aRecordedCall } from "./ledger/recorded-call.test-helper";
import { SeriesCounter, SeriesWindow } from "./series-counter";
import { CallFigure } from "./usage-counter";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

test("calls are gathered into buckets of the same length, and one without calls is left out", (): void => {
  const series = new SeriesCounter(windowOf(1000, 1399, 4));

  series.add(callAt(1000), cost(10));
  series.add(callAt(1099), cost(30));
  series.add(callAt(1300), cost(5));

  expect(series.soFar()).toEqual({
    axis: "time",
    from: "1970-01-01T00:00:01.000Z",
    to: "1970-01-01T00:00:01.399Z",
    bucketLengthInMilliseconds: 100,
    doubtsBefore: { callsWithoutPrice: 0, callsInDoubt: 0 },
    buckets: [
      {
        startsAt: "1970-01-01T00:00:01.000Z",
        calls: 2,
        callsWithoutPrice: 0,
        callsInDoubt: 0,
        bite: { sum: 40, highest: 30, runningTotal: 40 },
        costInDollars: { sum: 80, highest: 60, runningTotal: 80 },
      },
      {
        startsAt: "1970-01-01T00:00:01.300Z",
        calls: 1,
        callsWithoutPrice: 0,
        callsInDoubt: 0,
        bite: { sum: 5, highest: 5, runningTotal: 45 },
        costInDollars: { sum: 10, highest: 10, runningTotal: 90 },
      },
    ],
  });
});

test("a call from before the series counts in the running totals and not in the buckets", (): void => {
  const series = new SeriesCounter(windowOf(1000, 1999, 1));

  series.add(callAt(999), cost(10));
  series.add(callAt(1000), cost(1));
  series.add(callAt(1999), cost(2));

  expect(series.soFar().buckets).toMatchObject([{ calls: 2, bite: { sum: 3, highest: 2, runningTotal: 13 } }]);
});

test("the order in which the calls come changes nothing", (): void => {
  const inOrder = new SeriesCounter(windowOf(1000, 2999, 2));
  const outOfOrder = new SeriesCounter(windowOf(1000, 2999, 2));
  const times: number[] = [500, 1000, 1200, 2500];

  times.forEach((time: number): void => inOrder.add(callAt(time), cost(time)));
  times.toReversed().forEach((time: number): void => outOfOrder.add(callAt(time), cost(time)));

  expect(outOfOrder.soFar()).toEqual(inOrder.soFar());
});

test("calls without a sure price are counted in their bucket and add nothing that is not known", (): void => {
  const series = new SeriesCounter(windowOf(1000, 1000, 500));

  series.add(aRecordedCall({ isInDoubt: true }), { isKnown: false, unknown: "model" });
  series.add(aRecordedCall({ isInDoubt: true }), cost(3));

  expect(series.soFar().buckets).toMatchObject([
    { calls: 2, callsWithoutPrice: 1, callsInDoubt: 2, bite: { sum: 3, highest: 3, runningTotal: 3 } },
  ]);
});

test("calls without a sure price from before the series are told, because its running totals hold them", (): void => {
  const series = new SeriesCounter(windowOf(1000, 1999, 1));

  series.add(callAt(100), { isKnown: false, unknown: "model" });
  series.add(callAt(200), { isKnown: false, unknown: "model" });
  series.add(aRecordedCall({ time: new Date(999), isInDoubt: true }), cost(3));
  series.add(callAt(1000), cost(5));

  expect(series.soFar()).toMatchObject({
    doubtsBefore: { callsWithoutPrice: 2, callsInDoubt: 1 },
    buckets: [{ calls: 1, callsWithoutPrice: 0, callsInDoubt: 0, bite: { runningTotal: 8 } }],
  });
});

test.each([
  ["a single moment", 1000, 1000, 500, 1, 1],
  ["fewer milliseconds than points", 1000, 1009, 500, 1, 10],
  ["exactly as many milliseconds as points", 1000, 1009, 10, 1, 10],
  ["one millisecond more than points", 1000, 1010, 10, 2, 6],
])(
  "a series of %s has at most as many buckets as points",
  (_case: string, from: number, to: number, points: number, length: number, count: number): void => {
    const series = new SeriesCounter(windowOf(from, to, points));

    for (let time: number = from; time <= to; time += 1) {
      series.add(callAt(time), cost(1));
    }

    const { bucketLengthInMilliseconds, buckets }: SessionSeries = series.soFar();
    expect(bucketLengthInMilliseconds).toBe(length);
    expect(buckets).toHaveLength(count);
    expect(buckets.reduce((calls: number, bucket: SeriesBucket): number => calls + bucket.calls, 0)).toBe(
      to - from + 1,
    );
  },
);

function windowOf(from: number, to: number, points: number): SeriesWindow {
  return { from: new Date(from), to: new Date(to), points };
}

function callAt(time: number): ReturnType<typeof aRecordedCall> {
  return aRecordedCall({ time: new Date(time) });
}

function cost(bite: number): CallFigure {
  return { isKnown: true, cost: { bite, costInDollars: 2 * bite } };
}
