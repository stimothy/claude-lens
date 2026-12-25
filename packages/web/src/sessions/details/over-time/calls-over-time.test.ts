import { expect, test } from "vitest";

import { anEmptySeries, aSeries, MadeUpBucket } from "../../../api/session-series.test-helper";
import { callsOverTime, CallsOverTime, TotalsAt } from "./calls-over-time";
import { PriceDoubts, SessionSeries } from "@claude-lens/contract";

const START: number = Date.parse("2026-12-24T10:05:00.000Z");
const MINUTE = 60_000;

test("a session without calls has nothing over time", (): void => {
  expect(callsOverTime(anEmptySeries())).toBeNull();
});

test("the totals begin at nothing and stand at the end of each stretch that has calls", (): void => {
  const series: SessionSeries = aSeries([{ calls: 2, bite: 1000 }, null, null, { calls: 3, bite: 3000 }]);

  const calls: CallsOverTime | null = callsOverTime(series);

  expect(calls).toEqual({
    window: { from: START, to: START + 4 * MINUTE },
    totals: [
      { time: START, calls: 0, callsSoFar: 0, bite: 0, costInDollars: 0, isUnsure: false },
      { time: START + MINUTE, calls: 2, callsSoFar: 2, bite: 1000, costInDollars: 0.005, isUnsure: false },
      { time: START + 4 * MINUTE, calls: 3, callsSoFar: 5, bite: 4000, costInDollars: 0.02, isUnsure: false },
    ],
  });
});

test("the last stretch ends with the last call and not later", (): void => {
  const to: string = new Date(START + MINUTE + 1000).toISOString();

  const calls: CallsOverTime | null = callsOverTime({ ...aSeries([{}, {}]), to });

  expect(calls?.window.to).toBe(START + MINUTE + 1000);
  expect(calls?.totals.at(-1)?.time).toBe(START + MINUTE + 1000);
});

test("a series that begins later starts at the total from before it", (): void => {
  const series: SessionSeries = aSeries([{ bite: 5000 }, { bite: 1000 }, { bite: 1000 }]);

  const calls: CallsOverTime | null = callsOverTime({
    ...series,
    from: new Date(START + MINUTE).toISOString(),
    buckets: series.buckets.slice(1),
  });

  expect(calls?.totals.map(({ bite, costInDollars }: TotalsAt): number[] => [bite, costInDollars])).toEqual([
    [5000, expect.closeTo(0.025)],
    [6000, expect.closeTo(0.03)],
    [7000, expect.closeTo(0.035)],
  ]);
});

test.each([
  ["a call without a price", { callsWithoutPrice: 1 }, {}, [false, false, true, true]],
  ["a call in doubt", { callsInDoubt: 1 }, {}, [false, false, true, true]],
  ["a call without a price from before the series", {}, { callsWithoutPrice: 1 }, [true, true, true, true]],
  ["a call in doubt from before the series", {}, { callsInDoubt: 1 }, [true, true, true, true]],
])(
  "the totals are unsure from %s on",
  (_: string, second: MadeUpBucket, before: Partial<PriceDoubts>, expected: boolean[]): void => {
    const series: SessionSeries = aSeries([{}, second, {}]);

    const calls: CallsOverTime | null = callsOverTime({
      ...series,
      doubtsBefore: { ...series.doubtsBefore, ...before },
    });

    expect(calls?.totals.map(({ isUnsure }: TotalsAt): boolean => isUnsure)).toEqual(expected);
  },
);
