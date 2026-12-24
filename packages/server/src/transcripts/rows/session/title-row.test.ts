import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { customTitleRow, generatedTitleRow, MadeUpRow, rowLine, SESSION_ID } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a title says which session has it and who chose it", (): void => {
  const generated: MadeUpRow = generatedTitleRow({ aiTitle: "Bake a dozen rolls" });
  const custom: MadeUpRow = customTitleRow({ customTitle: "Rolls for Monday" });

  const readings: RowReading[] = [readRow(rowLine(generated)), readRow(rowLine(custom))];

  expect(readings).toEqual([
    {
      outcome: "fact",
      fact: { kind: "title", sessionId: SESSION_ID, title: "Bake a dozen rolls", source: "generated" },
      context: null,
      unknownParts: [],
    },
    {
      outcome: "fact",
      fact: { kind: "title", sessionId: SESSION_ID, title: "Rolls for Monday", source: "custom" },
      context: null,
      unknownParts: [],
    },
  ]);
});

test("unknown fields of a title are reported", (): void => {
  const rows: MadeUpRow[] = [generatedTitleRow({ ovenLight: "on" }), customTitleRow({ ovenLight: "on" })];

  const readings: RowReading[] = rows.map((row: MadeUpRow): RowReading => readRow(rowLine(row)));

  expect(readings).toMatchObject([{ unknownParts: ["ovenLight"] }, { unknownParts: ["ovenLight"] }]);
});

test.each([undefined, 7])("a title is refused when the session and the title are %s", (value: unknown): void => {
  const generated: string = rowLine(generatedTitleRow({ sessionId: value, aiTitle: value }));
  const custom: string = rowLine(customTitleRow({ sessionId: value, customTitle: value }));

  expect((): RowReading => readRow(generated)).toThrow(new UnreadableRowError("ai-title", ["sessionId", "aiTitle"]));
  expect((): RowReading => readRow(custom)).toThrow(
    new UnreadableRowError("custom-title", ["sessionId", "customTitle"]),
  );
});
