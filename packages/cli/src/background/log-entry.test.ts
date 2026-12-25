import { expect, test } from "vitest";

import { entryOf, textsOf } from "./log-entry";

const TIME = new Date("2026-12-24T13:20:00.007Z");

test("an entry begins with its time and the process that wrote it", (): void => {
  expect(entryOf("The oven is on.\n", TIME, 4711)).toBe("2026-12-24T13:20:00.007Z [4711] The oven is on.\n");
});

test.each<[string, string, string[]]>([
  ["nothing", "", []],
  ["its own entries", entry("The oven is on.") + entry("The oven is hot."), ["The oven is on.", "The oven is hot."]],
  ["an entry of several lines", entry("TypeError\n    at oven.ts:1:1"), ["TypeError\n    at oven.ts:1:1"]],
  [
    "entries between those of another process",
    entry("It is dark.\n    at lamp.ts:1:1", 47110) + entry("The oven is on.") + entry("It is light.", 471),
    ["The oven is on."],
  ],
  [
    "what Node.js wrote before the process could write entries",
    "node:internal/modules:1\n\nError: Cannot find it\n",
    ["node:internal/modules:1\n\nError: Cannot find it"],
  ],
])("of a log with %s, the texts of one process are read", (_name: string, log: string, texts: string[]): void => {
  expect(textsOf(log, 4711)).toEqual(texts);
});

function entry(text: string, processId: number = 4711): string {
  return entryOf(`${text}\n`, TIME, processId);
}
