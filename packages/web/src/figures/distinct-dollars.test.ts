import { expect, test } from "vitest";

import { DollarTotal } from "./distinct-dollars";
import { Formats } from "./formats";

const AMERICAN = new Formats("en-US", "UTC");

test.each<[string, number[], string[]]>([
  ["amounts that differ in their cents", [6.6, 12.9, 112.276], ["$6.60", "$12.90", "$112.28"]],
  ["small amounts", [0.000792, 0.00274, 0.00369, 0.00381], ["$0.0008", "$0.0027", "$0.0037", "$0.0038"]],
  ["two amounts of the same cents among others", [6.601, 6.604, 12.9], ["$6.601", "$6.604", "$12.90"]],
  ["an amount that needs no further digit", [6.6, 6.604], ["$6.60", "$6.604"]],
  ["amounts that are the same", [0, 0, 6.6, 6.6], ["$0.00", "$0.00", "$6.60", "$6.60"]],
  ["one amount below a cent", [0.004, 0.004, 0.02], ["< $0.01", "< $0.01", "$0.02"]],
  ["amounts that no digit of use tells apart", [6.6, 6.6 + 1e-14], ["$6.60", "$6.60"]],
])(
  "a column with %s has cents, and more digits only where they tell two apart",
  (_: string, amounts: number[], expected: string[]): void => {
    const totals: DollarTotal[] = amounts.map((amount: number): DollarTotal => ({ amount, isLeast: false }));

    expect(AMERICAN.dollarsInColumn(totals)).toEqual(expected);
  },
);

test.each<[string, DollarTotal[], string[]]>([
  ["cents", [{ amount: 6.609, isLeast: true }], ["$6.60"]],
  [
    "further digits",
    [6.6081, 6.6089].map((amount: number): DollarTotal => ({ amount, isLeast: true })),
    ["$6.6081", "$6.6089"],
  ],
  [
    "digits that tell it from a sure one",
    [
      { amount: 6.604, isLeast: false },
      { amount: 6.6069, isLeast: true },
    ],
    ["$6.604", "$6.606"],
  ],
])(
  "an amount in a column that is a least one is rounded down to %s",
  (_: string, totals: DollarTotal[], expected: string[]): void => {
    expect(AMERICAN.dollarsInColumn(totals)).toEqual(expected);
  },
);
