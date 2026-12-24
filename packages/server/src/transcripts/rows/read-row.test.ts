import { expect, test } from "vitest";

import { readRow } from "./read-row";
import {
  attachmentRow,
  callRow,
  MadeUpRow,
  rowLine,
  SESSION_ID,
  toolResultRow,
  turnDurationRow,
} from "./row-builders.test-helper";
import { RowReading } from "./row-reading";
import { UnreadableRowError } from "./unreadable-row-error";

test("a row of the conversation without a fact still says where it belongs", (): void => {
  const row: MadeUpRow = attachmentRow({
    uuid: "row-7",
    timestamp: "2026-01-15T10:30:00.250Z",
    cwd: "/home/ada/bakery",
    gitBranch: "main",
    version: "2.1.358",
    entrypoint: "cli",
    sessionKind: "bg",
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({
    outcome: "noFact",
    rowType: "attachment",
    context: {
      sessionId: SESSION_ID,
      agentId: null,
      uuid: "row-7",
      parentUuid: null,
      promptId: null,
      time: new Date("2026-01-15T10:30:00.250Z"),
      folder: "/home/ada/bakery",
      branch: "main",
      version: "2.1.358",
      entrypoint: "cli",
      sessionKind: "bg",
    },
    unknownParts: [],
  });
});

test("a system row is known by its subtype", (): void => {
  const known: RowReading = readRow(rowLine(turnDurationRow()));
  const unknown: RowReading = readRow(rowLine(turnDurationRow({ subtype: "oven_light" })));

  expect(known).toMatchObject({ outcome: "noFact", rowType: "system/turn_duration", context: { agentId: null } });
  expect(unknown).toEqual({ outcome: "unknownRow", rowType: "system/oven_light" });
});

test("a row of a known type that belongs to no place in the conversation has no context", (): void => {
  const row: MadeUpRow = { type: "ai-title", aiTitle: "Rolls", sessionId: SESSION_ID };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({ outcome: "noFact", rowType: "ai-title", context: null, unknownParts: [] });
});

test("a row of an unknown type is reported by its type", (): void => {
  const row: MadeUpRow = { type: "oven-light", on: true };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({ outcome: "unknownRow", rowType: "oven-light" });
});

test("a type that names something every object has is unknown like any other", (): void => {
  const row: MadeUpRow = { type: "constructor" };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({ outcome: "unknownRow", rowType: "constructor" });
});

test.each([
  '{"type": "assistant", "text": "SECRET',
  "SECRET",
  '["SECRET"]',
  "null",
  '{"text": "SECRET"}',
  '{"type": 7}',
])("a line that is no object with a type is refused without quoting it: %s", (line: string): void => {
  const error: unknown = errorOf((): RowReading => readRow(line));

  expect(error).toEqual(new UnreadableRowError(null, []));
  expect(error).not.toHaveProperty("cause");
  expect(String(error)).not.toContain("SECRET");
});

test("a row whose context is malformed is refused, and only the names of its fields are told", (): void => {
  const line: string = rowLine(attachmentRow({ timestamp: "SECRET", cwd: undefined, attachment: { text: "SECRET" } }));

  const error: unknown = errorOf((): RowReading => readRow(line));

  expect(error).toEqual(new UnreadableRowError("attachment", ["timestamp", "cwd"]));
  expect(JSON.stringify(error)).not.toContain("SECRET");
});

test("what Claude writes and what a tool returns never leaves the row", (): void => {
  const answer: MadeUpRow = callRow({ message: { content: [{ type: "text", text: "SECRET" }] } });
  const result: MadeUpRow = toolResultRow({
    message: { role: "user", content: [{ type: "tool_result", content: "SECRET" }] },
    toolUseResult: { stdout: "SECRET" },
  });

  const readings: RowReading[] = [readRow(rowLine(answer)), readRow(rowLine(result))];

  expect(JSON.stringify(readings)).not.toContain("SECRET");
});

function errorOf(action: () => unknown): unknown {
  try {
    action();
  } catch (error: unknown) {
    return error;
  }

  throw new Error("The action was expected to fail.");
}
