import { expect, test } from "vitest";

import { readRow } from "./read-row";
import {
  apiErrorRow,
  attachmentRow,
  callRow,
  MadeUpRow,
  promptRow,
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
    parentUuid: "row-6",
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
      parentUuid: "row-6",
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

test("a branch, a version and an entry point that a row does not name are open and reported as unknown", (): void => {
  const missing: MadeUpRow = {
    gitBranch: undefined,
    version: undefined,
    entrypoint: undefined,
    sessionKind: undefined,
  };
  const context: MadeUpRow = { branch: null, version: null, entrypoint: null, sessionKind: null };
  const unknownParts: string[] = ["gitBranch", "version", "entrypoint"];

  const withoutFact: RowReading[] = [attachmentRow(missing), toolResultRow(missing)].map((row: MadeUpRow): RowReading =>
    readRow(rowLine(row)),
  );
  const facts: RowReading[] = [callRow({ row: missing }), promptRow(missing), apiErrorRow(missing)].map(
    (row: MadeUpRow): RowReading => readRow(rowLine(row)),
  );

  for (const reading of withoutFact) {
    expect(reading).toMatchObject({ outcome: "noFact", context, unknownParts });
  }
  for (const reading of facts) {
    expect(reading).toMatchObject({ outcome: "fact", context, unknownParts });
  }
});

test("a system row is known by its subtype", (): void => {
  const known: RowReading = readRow(rowLine(turnDurationRow()));
  const unknown: RowReading = readRow(rowLine(turnDurationRow({ subtype: "oven_light" })));
  const malformed: RowReading = readRow(rowLine(turnDurationRow({ subtype: 7 })));

  expect(known).toMatchObject({ outcome: "noFact", rowType: "system/turn_duration", context: { agentId: null } });
  expect(unknown).toEqual({ outcome: "unknownRow", rowType: "system/oven_light" });
  expect(malformed).toEqual({ outcome: "unknownRow", rowType: "system" });
});

test.each(["away_summary", "compact_boundary", "informational", "turn_duration"])(
  "a system row of the kind %s is known and says where it belongs",
  (subtype: string): void => {
    const row: MadeUpRow = turnDurationRow({ subtype });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      outcome: "noFact",
      rowType: `system/${subtype}`,
      context: { sessionId: SESSION_ID },
    });
  },
);

test.each([
  "agent-name",
  "agent-setting",
  "ai-title",
  "api-request-blob",
  "api-request-route",
  "api-request-shape",
  "atis-latch",
  "bridge-session",
  "call-started",
  "cost-state",
  "custom-title",
  "data-flow-records",
  "derived-from",
  "file-history-delta",
  "file-history-snapshot",
  "last-prompt",
  "mode",
  "permission-mode",
  "pr-link",
  "queue-operation",
  "relocated",
  "session-owner",
  "tools-used",
])(
  "a row of the type %s is known and has no context, because it belongs to no place in the conversation",
  (type: string): void => {
    const row: MadeUpRow = { type, sessionId: SESSION_ID };

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toEqual({ outcome: "noFact", rowType: type, context: null, unknownParts: [] });
  },
);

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

test("a row is refused when a field of its context is malformed, also one that it may lack", (): void => {
  const fields: string[] = [
    "sessionId",
    "agentId",
    "uuid",
    "parentUuid",
    "promptId",
    "timestamp",
    "cwd",
    "gitBranch",
    "version",
    "entrypoint",
    "sessionKind",
  ];
  const malformed: MadeUpRow = Object.fromEntries(fields.map((field: string): [string, number] => [field, 7]));
  const line: string = rowLine(attachmentRow(malformed));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("attachment", fields));
});

test("a row that does not say where it belongs is refused, and only the names of its fields are told", (): void => {
  const line: string = rowLine(
    attachmentRow({
      sessionId: undefined,
      uuid: undefined,
      timestamp: "SECRET",
      cwd: undefined,
      attachment: { text: "SECRET" },
    }),
  );

  const error: unknown = errorOf((): RowReading => readRow(line));

  expect(error).toEqual(new UnreadableRowError("attachment", ["sessionId", "uuid", "timestamp", "cwd"]));
  expect(JSON.stringify(error)).not.toContain("SECRET");
});

test.each([undefined, "2026-01-15T10:30:00.250", "2026-01-15T10:30:00.250+01:00"])(
  "a row is refused when its time is not in UTC: %s",
  (timestamp: string | undefined): void => {
    const line: string = rowLine(attachmentRow({ timestamp }));

    expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("attachment", ["timestamp"]));
  },
);

test("a type or a subtype that is no short name is withheld from a reading", (): void => {
  const lines: string[] = [
    rowLine({ type: "SECRET type" }),
    rowLine(turnDurationRow({ subtype: "SECRET subtype" })),
    rowLine(toolResultRow({ subtype: "SECRET subtype" })),
  ];

  const readings: RowReading[] = lines.map(readRow);

  expect(readings).toMatchObject([
    { outcome: "unknownRow", rowType: "<withheld>" },
    { outcome: "unknownRow", rowType: "system/<withheld>" },
    { outcome: "noFact", rowType: "user/<withheld>" },
  ]);
  expect(JSON.stringify(readings)).not.toContain("SECRET");
});

test("a subtype that is no short name is withheld from an error", (): void => {
  const line: string = rowLine(callRow({ row: { subtype: "SECRET subtype", uuid: undefined } }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("assistant/<withheld>", ["uuid"]));
});

test("the name of an unknown field that is no short name is withheld", (): void => {
  const row: MadeUpRow = callRow({ row: { "SECRET one": 1, "SECRET two": 2 }, usage: { "SECRET three": 3 } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { unknownUsageParts: ["message.usage.<withheld>"] },
    unknownParts: ["message.usage.<withheld>", "<withheld>"],
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("lists that are nested without end are read like any other unknown part", (): void => {
  const depth = 100_000;
  const nested: string = "[".repeat(depth) + "]".repeat(depth);
  const call: string = rowLine(callRow({ usage: { iterations: "NESTED" } })).replace('"NESTED"', nested);
  const apiError: string = rowLine(apiErrorRow({ message: "NESTED" })).replace('"NESTED"', nested);

  const readings: RowReading[] = [readRow(call), readRow(apiError)];

  expect(readings).toMatchObject([
    { fact: { kind: "call" }, unknownParts: ["message.usage.iterations"] },
    { fact: { kind: "apiError" }, unknownParts: [] },
  ]);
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
