import { expect, test } from "vitest";

import { KnownTotal } from "./distinct-dollars";
import { Formats } from "./formats";

const AMERICAN = new Formats("en-US", "UTC");
const COLUMNS = 500;
const ROWS = 6;
// Four times as many as the table beside the charts of a session can have.
const ROWS_OF_LONG_COLUMN = 2000;

test.each<[string, number[], string[]]>([
  ["amounts that differ in their cents", [6.6, 12.9, 112.276], ["$6.60", "$12.90", "$112.28"]],
  ["small amounts", [0.000792, 0.00274, 0.00369, 0.00381], ["$0.0008", "$0.0027", "$0.0037", "$0.0038"]],
  ["two amounts of the same cents among others", [6.601, 6.604, 12.9], ["$6.601", "$6.604", "$12.90"]],
  ["an amount that needs no further digit", [6.6, 6.604], ["$6.60", "$6.604"]],
  ["an amount that few digits would round to nothing", [0.0004, 0.001], ["$0.0004", "$0.001"]],
  ["amounts around a cent", [0.0049, 0.0096, 0.0139], ["$0.005", "$0.01", "$0.014"]],
  ["one amount below a cent and one that rounds to a cent", [0.0096, 0.0139], ["< $0.01", "$0.01"]],
  ["amounts that are the same", [0, 0, 6.6, 6.6], ["$0.00", "$0.00", "$6.60", "$6.60"]],
  ["one amount below a cent", [0.004, 0.004, 0.02], ["< $0.01", "< $0.01", "$0.02"]],
  ["two amounts that no digit of use tells apart", [6.6, 6.6 + 1e-14, 6.604], ["$6.60", "$6.60", "$6.604"]],
])(
  "a column with %s has cents, and more digits only where they tell two apart",
  (_: string, amounts: number[], expected: string[]): void => {
    const totals: KnownTotal[] = amounts.map((amount: number): KnownTotal => ({ amount, isLeast: false }));

    expect(AMERICAN.dollarsInColumn(totals)).toEqual(expected);
  },
);

test.each<[string, KnownTotal[], string[]]>([
  ["cents", [{ amount: 6.609, isLeast: true }], ["$6.60"]],
  [
    "further digits",
    [6.6081, 6.6089].map((amount: number): KnownTotal => ({ amount, isLeast: true })),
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
  [
    "the same as a sure one before it",
    [
      { amount: 6.606, isLeast: false },
      { amount: 6.606, isLeast: true },
    ],
    ["$6.60", "$6.60"],
  ],
  [
    "cents, while a sure one below a cent stays above nothing",
    [
      { amount: 0.004, isLeast: false },
      { amount: 6.606, isLeast: true },
    ],
    ["< $0.01", "$6.60"],
  ],
  [
    "digits that keep the total from falling below a cent",
    [
      { amount: 0.004, isLeast: false },
      { amount: 0.006, isLeast: false },
      { amount: 0.006, isLeast: true },
    ],
    ["$0.004", "$0.006", "$0.006"],
  ],
  [
    "digits below a cent, also those of a sure one before it",
    [
      { amount: 0.004, isLeast: false },
      { amount: 0.004, isLeast: true },
    ],
    ["$0.004", "$0.004"],
  ],
])(
  "an amount in a column that is a least one is rounded down to %s",
  (_: string, totals: KnownTotal[], expected: string[]): void => {
    expect(AMERICAN.dollarsInColumn(totals)).toEqual(expected);
  },
);

// Its time is what this test holds, by the limit that every test has. A way of telling the costs apart that compares each with
// all others takes about a thousand times as long and passes the limit, while the page of a long session would stand still.
test("a long column is written in a time that grows with its length alone", (): void => {
  const totals: KnownTotal[] = Array.from({ length: ROWS_OF_LONG_COLUMN }, (_: unknown, row: number): KnownTotal => ({
    amount: (row + 1) / 10_000,
    isLeast: false,
  }));

  const texts: string[] = AMERICAN.dollarsInColumn(totals);

  expect(new Set(texts).size).toBe(ROWS_OF_LONG_COLUMN);
});

test("in a made-up column, no total falls and no two different ones read the same", (): void => {
  const nextShare: () => number = madeUpShares();

  for (let column = 0; column < COLUMNS; column += 1) {
    const totals: KnownTotal[] = aGrowingColumn(nextShare);

    const texts: string[] = AMERICAN.dollarsInColumn(totals);

    const read: number[] = texts.map(amountRead);
    const amounts: number[] = totals.map(({ amount }: KnownTotal): number => amount);
    expect(read, texts.join(", ")).toEqual(read.toSorted((first: number, second: number): number => first - second));
    expect(new Set(texts).size, texts.join(", ")).toBe(new Set(amounts).size);
  }
});

/** A column that grows by up to a tenth of a cent, a cent, ten cents or a dollar, and is in doubt from some row on. */
function aGrowingColumn(nextShare: () => number): KnownTotal[] {
  const largestStep: number = 10 ** -Math.floor(nextShare() * 4);
  const firstInDoubt: number = Math.floor(nextShare() * (ROWS + 1));
  let millionths = 0;

  return Array.from({ length: ROWS }, (_: unknown, row: number): KnownTotal => {
    // Every other row has cost nothing, so the total stays the same.
    millionths += nextShare() < 0.5 ? 0 : Math.ceil(nextShare() * largestStep * 1_000_000);

    return { amount: millionths / 1_000_000, isLeast: row >= firstInDoubt };
  });
}

/** The same shares between 0 and 1 in every run, so that the test cannot fail only sometimes. */
function madeUpShares(): () => number {
  let state = 1;

  return (): number => {
    state = (state * 48_271) % 2_147_483_647;

    return state / 2_147_483_647;
  };
}

/** What a reader takes from a text. Less than a cent lies above everything that is written with digits below a cent. */
function amountRead(text: string): number {
  return text === "< $0.01" ? 0.009_999_9 : Number(text.replace(/[$,]/g, ""));
}
