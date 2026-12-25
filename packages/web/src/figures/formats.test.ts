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
  [0.0099, "$0.00"],
  [12.478, "$12.47"],
])("at least %d dollars are never rounded up: %s", (amount: number, text: string): void => {
  expect(AMERICAN.dollarsRoundedDown(amount)).toBe(text);
});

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

test("a count keeps every digit", (): void => {
  expect(AMERICAN.count(12_345)).toBe("12,345");
});

test("everything follows the language and the time zone", (): void => {
  const moment = "2026-12-24T23:30:00.000Z";

  const texts: string[] = [
    AMERICAN.moment(moment),
    GERMAN.moment(moment),
    GERMAN.dollars(12.478),
    GERMAN.dollars(0.001),
    GERMAN.dollarsRoundedDown(12.478),
    GERMAN.short(2_500_000),
    GERMAN.shortRoundedDown(2_500_000),
    GERMAN.count(12_345),
  ].map(withPlainSpaces);

  expect(texts).toEqual([
    "Dec 24, 2026, 11:30 PM",
    "25.12.2026, 00:30",
    "12,48 $",
    "< 0,01 $",
    "12,47 $",
    "2,5 Mio.",
    "2,5 Mio.",
    "12.345",
  ]);
});

// The browser and Node.js put spaces between a number and its unit at which no line breaks.
function withPlainSpaces(text: string): string {
  return text.replace(/\s/g, " ");
}
