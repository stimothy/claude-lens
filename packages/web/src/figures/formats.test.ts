import { expect, test } from "vitest";

import { Formats } from "./formats";

const AMERICAN = new Formats("en-US", "UTC");
// Berlin is an hour ahead of UTC in winter, so a moment late in the evening falls on the next day.
const GERMAN = new Formats("de-DE", "Europe/Berlin");

test.each([
  [0, "$0.00"],
  [0.000001, "< $0.01"],
  [0.0099, "< $0.01"],
  [0.01, "$0.01"],
  [12.478, "$12.48"],
  [1234567.891, "$1,234,567.89"],
])("%d dollars are written as %s", (amount: number, text: string): void => {
  expect(AMERICAN.dollars(amount)).toBe(text);
});

test.each([
  [0, "$0.00"],
  [0.0049, "$0.004"],
  [0.0099, "$0.009"],
  [0.000_049, "$0.00004"],
  [0.000_000_005, "$0.000000005"],
  [0.0149, "$0.01"],
  [12.478, "$12.47"],
])(
  "at least %d dollars are never rounded up, and below a cent never to nothing: %s",
  (amount: number, text: string): void => {
    expect(AMERICAN.dollarsRoundedDown(amount)).toBe(text);
  },
);

test.each([
  [0, "0"],
  [0.126, "0.126"],
  [999.6, "1K"],
  [12_345, "12.3K"],
  [2_500_000, "2.5M"],
  [1_238_000, "1.24M"],
  [1_234_567_890, "1.23B"],
])("a large number is written short, with three digits: %d as %s", (amount: number, text: string): void => {
  expect(AMERICAN.short(amount)).toBe(text);
});

test("a large number that is a least one is never rounded up", (): void => {
  expect(AMERICAN.shortRoundedDown(1_238_000)).toBe("1.23M");
});

test.each([
  ["all sure", false, ["1,238,001", "1,238,001"]],
  ["in doubt at the end, where it may not seem to fall", true, ["1,238,000", "1,238,000"]],
])("a column of counts that is %s has every digit", (_: string, isLeast: boolean, expected: string[]): void => {
  const amount = 1_238_000.6;

  expect(
    AMERICAN.countsInColumn([
      { amount, isLeast: false },
      { amount, isLeast },
    ]),
  ).toEqual(expected);
});

test.each([
  [0, "$0"],
  [0.00025, "$0.00025"],
  [0.0075, "$0.0075"],
  [12.478, "$12.5"],
  [1250, "$1.25K"],
  [2_500_000, "$2.5M"],
])("dollars beside each other are written short, with three digits: %d as %s", (amount: number, text: string): void => {
  expect(AMERICAN.shortDollars(amount)).toBe(text);
});

test("a count keeps every digit and shows no part of one, and a least one is never rounded up", (): void => {
  expect(AMERICAN.count(2_512_340.6)).toBe("2,512,341");
  expect(AMERICAN.countRoundedDown(2_512_340.6)).toBe("2,512,340");
});

test.each([
  [-5000, "< 1 min"],
  [0, "< 1 min"],
  [59_999, "< 1 min"],
  [60_000, "1 min"],
  [3_599_999, "59 min"],
  [3_600_000, "1 hr"],
  [10_439_999, "2 hr 53 min"],
  [86_399_999, "23 hr 59 min"],
  [86_400_000 + 1_800_000, "1 day"],
  [2 * 86_400_000 + 57_600_000 + 1_800_000, "2 days 16 hr"],
  [1234 * 86_400_000, "1,234 days"],
])("%d milliseconds are written as %s, never rounded up", (milliseconds: number, text: string): void => {
  expect(AMERICAN.duration(milliseconds)).toBe(text);
});

test("everything follows the language and the time zone", (): void => {
  const moment = "2026-12-24T23:30:00.000Z";

  const texts: string[] = [
    AMERICAN.moment(moment),
    GERMAN.moment(moment),
    GERMAN.dollars(12.478),
    GERMAN.dollars(0.001),
    GERMAN.dollarsRoundedDown(12.478),
    GERMAN.dollarsRoundedDown(0.0049),
    GERMAN.short(2_500_000),
    GERMAN.shortRoundedDown(2_500_000),
    GERMAN.shortDollars(2_500_000),
    ...GERMAN.dollarsInColumn([{ amount: 6.6, isLeast: false }]),
    GERMAN.count(12_345),
    GERMAN.countRoundedDown(12_345),
    GERMAN.duration(94_000_000),
    GERMAN.duration(1000),
  ].map(withPlainSpaces);

  expect(texts).toEqual([
    "Dec 24, 2026, 11:30 PM",
    "25.12.2026, 00:30",
    "12,48 $",
    "< 0,01 $",
    "12,47 $",
    "0,004 $",
    "2,5 Mio.",
    "2,5 Mio.",
    "2,5 Mio. $",
    "6,60 $",
    "12.345",
    "12.345",
    "1 Tg., 2 Std.",
    "< 1 Min.",
  ]);
});

test.each([
  [0, "0 kB"],
  [512, "0.512 kB"],
  [4096, "4.1 kB"],
  [4_120_000, "4.12 MB"],
  [48_210_000, "48.2 MB"],
  [999_999, "1,000 kB"],
  [1_340_000_000, "1.34 GB"],
  [5_000_000_000_000, "5,000 GB"],
])("a file of %d bytes is as large as %s", (bytes: number, text: string): void => {
  expect(withPlainSpaces(AMERICAN.fileSize(bytes))).toBe(text);
});

test("a day without a time is the same day in every time zone", (): void => {
  const west = new Formats("en-US", "America/Los_Angeles");

  expect(west.days("2026-12-26", "2026-12-26")).toBe("Dec 26, 2026");
  expect(withPlainSpaces(west.days("2026-12-20", "2026-12-26"))).toBe("Dec 20 – 26, 2026");
});

test("a percentage is written with its sign", (): void => {
  expect(AMERICAN.percentage(80)).toBe("80%");
  expect(withPlainSpaces(GERMAN.percentage(80))).toBe("80 %");
});

// The browser and Node.js put spaces between a number and its unit at which no line breaks.
function withPlainSpaces(text: string): string {
  return text.replace(/\s/g, " ");
}
