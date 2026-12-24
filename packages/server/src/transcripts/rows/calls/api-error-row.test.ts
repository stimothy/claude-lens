import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { apiErrorRow, callRow, MadeUpRow, rowLine } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("the row of an API error says which request failed and why, and is no call", (): void => {
  const row: MadeUpRow = apiErrorRow({ requestRef: "request-7", error: "rate_limit" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", { kind: "apiError", requestId: "request-7", errorCode: "rate_limit" });
});

test("the name of an error can have 64 letters", (): void => {
  const error: string = "a".repeat(64);

  const reading: RowReading = readRow(rowLine(apiErrorRow({ error })));

  expect(reading).toMatchObject({ fact: { errorCode: error }, unknownParts: [] });
});

test.each([undefined, null])(
  "an API error is read when its request and its code are %s",
  (nothing: undefined | null): void => {
    const row: MadeUpRow = apiErrorRow({ requestRef: nothing, error: nothing });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
    expect(reading).toHaveProperty("fact", { kind: "apiError", requestId: null, errorCode: null });
  },
);

test("an API error is refused when the link to its request is malformed", (): void => {
  const line: string = rowLine(apiErrorRow({ requestRef: 7 }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("assistant", ["requestRef"]));
});

test.each([
  ["words", "the key is not valid"],
  ["a capital", "rate_Limit"],
  ["a digit", "key_7"],
  ["an underscore in front", "_limit"],
  ["too many letters", "a".repeat(65)],
  ["a line break", "overloaded\nwarm"],
  ["a slash", "oven/key"],
  ["the signs of an address", "oven@bakery.example"],
  ["an at sign", "oven@bakery"],
  ["a dot", "oven.key"],
  ["a colon", "oven:key"],
  ["a hyphen", "oven-key"],
  ["fields of its own", { text: "closed" }],
])(
  "an error with %s is no short code, so it is reported as unknown and not carried on",
  (_reason: string, error: unknown): void => {
    const row: MadeUpRow = apiErrorRow({ error });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { errorCode: null }, unknownParts: ["error"] });
    expect(JSON.stringify(reading)).not.toContain(JSON.stringify(error));
  },
);

test("an unknown field of an API error is reported, because the shape of its row is assumed", (): void => {
  const row: MadeUpRow = apiErrorRow({ ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "apiError" }, unknownParts: ["ovenLight"] });
});

test.each([
  { input_tokens: 1 },
  { output_tokens: 1 },
  { cache_read_input_tokens: 1 },
  { cache_creation_input_tokens: 1 },
  { cache_creation: { ephemeral_5m_input_tokens: 1 } },
  { cache_creation: { ephemeral_1h_input_tokens: 1 } },
  { server_tool_use: { web_search_requests: 1 } },
  { input_tokens: -1 },
  { input_tokens: "none" },
])("an API error whose usage is %o stays an error, and its usage is reported as unknown", (usage: MadeUpRow): void => {
  const row: MadeUpRow = apiErrorRow({ message: { model: "<synthetic>", usage } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "apiError" }, unknownParts: ["message.usage"] });
});

test.each([
  undefined,
  null,
  {},
  { input_tokens: null, cache_creation: null, server_tool_use: null },
  { cache_creation: {}, server_tool_use: {} },
])("an API error whose usage is %o has no unknown parts", (usage: MadeUpRow | null | undefined): void => {
  const row: MadeUpRow = apiErrorRow({ message: { model: "<synthetic>", usage } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "apiError" }, unknownParts: [] });
});

test("an API error whose message is a text is read without a word of it", (): void => {
  const row: MadeUpRow = apiErrorRow({ message: "SECRET" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "apiError" }, unknownParts: [] });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test.each([false, "true"])(
  "a call stays a call when its row says %o to being an API error, and the field is reported",
  (isApiErrorMessage: unknown): void => {
    const row: MadeUpRow = callRow({ row: { isApiErrorMessage } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ outcome: "fact", fact: { kind: "call" }, unknownParts: ["isApiErrorMessage"] });
  },
);
