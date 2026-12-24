import { expect, test } from "vitest";

import { readRow } from "./read-row";
import { apiErrorRow, callRow, MadeUpRow, rowLine } from "./row-builders.test-helper";
import { RowReading } from "./row-reading";

test("the row of an API error says which request failed and why, and is no call", (): void => {
  const row: MadeUpRow = apiErrorRow({ requestRef: "request-7", error: "rate_limit" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", { kind: "apiError", requestId: "request-7", errorCode: "rate_limit" });
});

test("an API error is read when its row names neither the request nor a code and has no usage", (): void => {
  const row: MadeUpRow = apiErrorRow({
    requestRef: undefined,
    error: undefined,
    message: { model: "<synthetic>", content: [] },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toHaveProperty("fact", { kind: "apiError", requestId: null, errorCode: null });
});

test.each([
  ["words", "the key is not valid"],
  ["a capital", "rate_Limit"],
  ["a digit", "key_7"],
  ["too many letters", "a".repeat(65)],
])(
  "an error with %s is no short code, so it is reported as unknown and not carried on",
  (_reason: string, error: string): void => {
    const row: MadeUpRow = apiErrorRow({ error });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { errorCode: null }, unknownParts: ["error"] });
    expect(JSON.stringify(reading)).not.toContain(error);
  },
);

test("an unknown field of an API error is reported, because the shape of its row is assumed", (): void => {
  const row: MadeUpRow = apiErrorRow({ ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "apiError" }, unknownParts: ["ovenLight"] });
});

test("an API error whose row counts tokens stays an error, and its usage is reported as unknown", (): void => {
  const row: MadeUpRow = callRow({ row: { isApiErrorMessage: true } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "apiError" }, unknownParts: ["message.usage"] });
});

test("an answered call stays a call when its row says that it is no API error", (): void => {
  const row: MadeUpRow = callRow({ row: { isApiErrorMessage: false } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", fact: { kind: "call" } });
});
