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
  ["less than a second", 999, []],
  ["no time at all", 0, []],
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
