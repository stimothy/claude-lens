import { expect, test } from "vitest";

import { Formats } from "../figures";
import { TimeTick, timeTicks } from "./time-ticks";

const FORMATS = new Formats("en-US", "UTC");
const START: number = Date.parse("2026-12-24T10:05:00.000Z");

test.each([
  ["two hours", 7_200_000, ["10:05 AM", "10:35 AM", "11:05 AM", "11:35 AM", "12:05 PM"]],
  ["eight seconds", 8000, ["10:05:00 AM", "10:05:02 AM", "10:05:04 AM", "10:05:06 AM", "10:05:08 AM"]],
  [
    "three seconds, which are too few for five labels",
    3000,
    ["10:05:00 AM", "10:05:01 AM", "10:05:02 AM", "10:05:03 AM"],
  ],
  ["one second", 1000, ["10:05:00 AM", "10:05:01 AM"]],
  ["eight days", 691_200_000, ["Dec 24", "Dec 26", "Dec 28", "Dec 30", "Jan 1"]],
])(
  "the axis of %s has labels at equal distances, no two of them alike",
  (_: string, length: number, texts: string[]): void => {
    const ticks: TimeTick[] = timeTicks({ from: START, to: START + length }, FORMATS);

    expect(ticks.map(({ text }: TimeTick): string => text)).toEqual(texts);
    expect(ticks.map(({ time }: TimeTick): number => time)).toEqual(
      texts.map((_text: string, index: number): number => START + (length * index) / (texts.length - 1)),
    );
  },
);

test("the axis of an hour in which the clocks go back has as many labels as any other", (): void => {
  const from: number = Date.parse("2026-11-01T05:30:00Z");

  const ticks: TimeTick[] = timeTicks({ from, to: from + 3_600_000 }, new Formats("en-US", "America/New_York"));

  expect(ticks.map(({ text }: TimeTick): string => text)).toEqual([
    "1:30 AM EDT",
    "1:45 AM EDT",
    "1:00 AM EST",
    "1:15 AM EST",
    "1:30 AM EST",
  ]);
});

test("an axis whose two ends read alike says only when it begins", (): void => {
  expect(timeTicks({ from: START, to: START + 999 }, FORMATS)).toEqual([{ time: START, text: "10:05:00 AM" }]);
});
