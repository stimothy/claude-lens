import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { MadeUpRow, recapRow, rowLine } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a recap is read as it was written", (): void => {
  const row: MadeUpRow = recapRow({ content: "Rolls are done.\n(change this in /settings) " });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", { kind: "recap", text: "Rolls are done.\n(change this in /settings) " });
});

test("an unknown field of a recap is reported", (): void => {
  const row: MadeUpRow = recapRow({ ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["ovenLight"] });
});

test.each([undefined, null, 7])("a recap whose text is %s is refused", (content: unknown): void => {
  const line: string = rowLine(recapRow({ content }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("system/away_summary", ["content"]));
});
