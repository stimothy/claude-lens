import { expect, test } from "vitest";

import { LastAsked } from "./last-asked";

test("the values that nobody asked for the longest go until all fit together", (): void => {
  const kept: LastAsked<string> = textsOfTogether(6);
  kept.put("a", "11");
  kept.put("b", "22");
  kept.put("c", "33");
  kept.get("a");

  kept.put("d", "444");

  expect(valuesOf(kept)).toEqual(["11", undefined, undefined, "444"]);
});

test("a value takes the place of the one with its name, and makes room when it is smaller", (): void => {
  const kept: LastAsked<string> = textsOfTogether(4);
  kept.put("a", "111");

  kept.put("a", "1");
  kept.put("b", "222");

  expect(valuesOf(kept)).toEqual(["1", "222", undefined, undefined]);
});

test("a value that is too large by itself is not kept, takes the old one of its name away and leaves the others", (): void => {
  const kept: LastAsked<string> = textsOfTogether(4);
  kept.put("a", "11");
  kept.put("b", "22");

  kept.put("b", "22222");

  expect(valuesOf(kept)).toEqual(["11", undefined, undefined, undefined]);
});

/** Keeps texts, each of which measures as much as it is long. */
function textsOfTogether(capacity: number): LastAsked<string> {
  return new LastAsked(capacity, ({ length }: string): number => length);
}

function valuesOf(kept: LastAsked<string>): (string | undefined)[] {
  return ["a", "b", "c", "d"].map((name: string): string | undefined => kept.get(name));
}
