import { expect, test } from "vitest";

import { readRow } from "./read-row";
import { apiErrorRow, MadeUpRow, rowLine } from "./row-builders.test-helper";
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

test("an error that is no short code is reported as unknown and its words are not carried on", (): void => {
  const row: MadeUpRow = apiErrorRow({ error: "The key sk-made-up is not valid." });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { errorCode: null }, unknownParts: ["error"] });
});
