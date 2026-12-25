import { expect, test } from "vitest";

import { Formats } from "../figures";
import { amountTicks } from "./amount-ticks";

test.each([
  [0, [0, 1]],
  [1, [0, 0.2, 0.4, 0.6, 0.8, 1]],
  [0.1 + 0.2, [0, 0.1, 0.2, 0.3]],
  [1.01, [0, 0.25, 0.5, 0.75, 1, 1.25]],
  [1.3, [0, 0.5, 1, 1.5]],
  [2.6, [0, 1, 2, 3]],
  [5.1, [0, 2, 4, 6]],
  [0.000012, [0, 0.0000025, 0.000005, 0.0000075, 0.00001, 0.0000125]],
  [2_178_000, [0, 500_000, 1_000_000, 1_500_000, 2_000_000, 2_500_000]],
])("an axis up to %d has round labels from 0 on that reach it", (highest: number, expected: number[]): void => {
  const ticks: number[] = amountTicks(highest);

  expect(ticks).toHaveLength(expected.length);
  expected.forEach((amount: number, index: number): void => expect(ticks[index]).toBeCloseTo(amount, 9));
});

test.each(["en-US", "de-DE", "ja-JP"])(
  "no two labels of an axis are alike in %s, however high it reaches",
  (locale: string): void => {
    const formats = new Formats(locale, "UTC");
    const twice: number[] = [];

    for (let highest = 1e-6; highest < 1e12; highest *= 1.07) {
      const ticks: number[] = amountTicks(highest);
      for (const texts of [
        ticks.map((amount: number): string => formats.short(amount)),
        ticks.map((amount: number): string => formats.shortDollars(amount)),
      ]) {
        if (new Set(texts).size < ticks.length) {
          twice.push(highest);
        }
      }
    }

    expect(twice).toEqual([]);
  },
);
