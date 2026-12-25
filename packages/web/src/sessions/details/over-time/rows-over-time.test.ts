import { expect, test } from "vitest";

import { aSeries, MadeUpBucket } from "../../../api/session-series.test-helper";
import { Formats } from "../../../figures";
import { callsOverTime, TotalsAt } from "./calls-over-time";
import { RowOverTime, rowsOverTime } from "./rows-over-time";
import { SessionSeries } from "@claude-lens/contract";

const FORMATS = new Formats("en-US", "UTC");
const MINUTE = 60_000;
const DAY: number = 24 * 60 * MINUTE;

test("a long session has a row for each twelfth of its time, with the totals at its end", (): void => {
  const series: SessionSeries = aSeries(
    Array.from({ length: 120 }, (): MadeUpBucket => ({ calls: 2, bite: 1000 })),
    MINUTE,
  );

  const rows: RowOverTime[] = rowsOf(series);

  expect(rows).toHaveLength(12);
  expect(rows[0]).toMatchObject({ until: "10:15 AM", calls: 20, bite: 10_000, costInDollars: 0.05, isUnsure: false });
  expect(rows.at(-1)).toMatchObject({ until: "12:05 PM", calls: 20, bite: 120_000 });
});

test("a stretch without calls has no row, and the row before it says until when its totals hold", (): void => {
  const series: SessionSeries = aSeries([
    { bite: 1000 },
    ...Array.from({ length: 118 }, (): null => null),
    { callsInDoubt: 1 },
  ]);

  const rows: RowOverTime[] = rowsOf(series);

  expect(rows.map(({ until, calls, isUnsure }: RowOverTime): unknown[] => [until, calls, isUnsure])).toEqual([
    ["10:06 AM", 1, false],
    ["12:05 PM", 1, true],
  ]);
});

test("each row of a session over several days says its day and its time", (): void => {
  const series: SessionSeries = aSeries([{}, {}, {}], DAY);

  const texts: string[] = rowsOf(series).map(({ until }: RowOverTime): string => until);

  expect(texts).toEqual(["Dec 25, 10:05 AM", "Dec 26, 10:05 AM", "Dec 27, 10:05 AM"]);
});

test("the rows in an hour in which the clocks go back name the time zone", (): void => {
  const from: number = Date.parse("2026-11-01T05:30:00Z");
  const totals: TotalsAt[] = [0, 1, 2, 3, 4].map((quarters: number): TotalsAt => ({
    time: from + quarters * 15 * MINUTE,
    calls: 1,
    callsSoFar: quarters,
    bite: 0,
    costInDollars: 0,
    isUnsure: false,
  }));

  const rows: RowOverTime[] = rowsOverTime(
    { window: { from, to: from + 60 * MINUTE }, totals },
    new Formats("en-US", "America/New_York"),
  );

  expect(rows.map(({ until }: RowOverTime): string => until)).toEqual([
    "1:45 AM EDT",
    "1:00 AM EST",
    "1:15 AM EST",
    "1:30 AM EST",
  ]);
});

test("a short session has fewer rows, so that no two of them have the same time", (): void => {
  const series: SessionSeries = aSeries(
    Array.from({ length: 50 }, (): MadeUpBucket => ({})),
    100,
  );

  const rows: RowOverTime[] = rowsOf(series);

  expect(rows.map(({ until }: RowOverTime): string => until)).toEqual([
    "10:05:00 AM",
    "10:05:01 AM",
    "10:05:02 AM",
    "10:05:03 AM",
    "10:05:04 AM",
    "10:05:05 AM",
  ]);
  expect(rows.map(({ calls }: RowOverTime): number => calls)).toEqual([8, 8, 9, 8, 8, 9]);
});

function rowsOf(series: SessionSeries): RowOverTime[] {
  const calls: ReturnType<typeof callsOverTime> = callsOverTime(series);

  return calls === null ? [] : rowsOverTime(calls, FORMATS);
}
