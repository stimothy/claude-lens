import { expect, test } from "vitest";

import { readRow } from "./read-row";
import {
  AGENT_ID,
  agentPromptRow,
  apiErrorRow,
  attachmentRow,
  callRow,
  compactionRow,
  copiedInto,
  forwardedPromptRow,
  localCommandRow,
  MadeUpRow,
  promptRow,
  queuedMessageRow,
  recapRow,
  rowLine,
  SESSION_ID,
  toolCallBlock,
  toolResultRow,
  turnDurationRow,
  writtenByAgent,
} from "./row-builders.test-helper";
import { FactReading, RowReading } from "./row-reading";
import { ToolCall, TranscriptFact } from "./transcript-fact";
import { UnreadableRowError } from "./unreadable-row-error";

// One of each kind of row that belongs to the conversation.
const CONVERSATION: MadeUpRow[] = [
  callRow(),
  toolResultRow(),
  apiErrorRow(),
  promptRow(),
  turnDurationRow(),
  recapRow(),
  queuedMessageRow(),
  compactionRow(),
  attachmentRow(),
  localCommandRow(),
];

const DEPTH = 100_000;
const NESTED_LISTS: string = "[".repeat(DEPTH) + "]".repeat(DEPTH);
const NESTED_OBJECTS: string = '{"a":'.repeat(DEPTH) + "1" + "}".repeat(DEPTH);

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
      isSidechain: false,
      uuid: "row-7",
      isCopy: false,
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

test("what a row does not say of its surroundings is open and reported as unknown", (): void => {
  const missing: MadeUpRow = {
    gitBranch: undefined,
    version: undefined,
    entrypoint: undefined,
    isSidechain: undefined,
    sessionKind: undefined,
  };
  const context: MadeUpRow = { isSidechain: null, branch: null, version: null, entrypoint: null, sessionKind: null };
  const unknownParts: string[] = ["gitBranch", "version", "entrypoint", "isSidechain"];

  const withoutFact: RowReading = readRow(rowLine(attachmentRow(missing)));
  const facts: RowReading[] = [
    callRow({ row: missing }),
    toolResultRow(missing),
    apiErrorRow(missing),
    promptRow(missing),
    turnDurationRow(missing),
    recapRow(missing),
    { ...queuedMessageRow(), ...missing },
    { ...compactionRow(), ...missing },
  ].map((row: MadeUpRow): RowReading => readRow(rowLine(row)));

  expect(withoutFact).toMatchObject({ outcome: "noFact", context, unknownParts });
  for (const reading of facts) {
    expect(reading).toMatchObject({ outcome: "fact", context, unknownParts });
  }
});

test("a row of an agent says which one, whatever kind of row it is", (): void => {
  const rows: MadeUpRow[] = [callRow(), toolResultRow(), agentPromptRow(), attachmentRow(), compactionRow()];

  const readings: RowReading[] = rows.map((row: MadeUpRow): RowReading => readRow(rowLine(writtenByAgent(row))));

  for (const reading of readings) {
    expect(reading).toMatchObject({ context: { agentId: AGENT_ID, isSidechain: true }, unknownParts: [] });
  }
});

test.each([
  ["of an agent but names none", { isSidechain: true, agentId: undefined }, { isSidechain: true, agentId: null }],
  [
    "of the main conversation but names an agent",
    { isSidechain: false, agentId: AGENT_ID },
    { isSidechain: false, agentId: AGENT_ID },
  ],
])(
  "a row that says it is %s is read, reports the agent and gives no text",
  (_reason: string, mismatch: MadeUpRow, context: MadeUpRow): void => {
    const rows: MadeUpRow[] = [
      callRow({ row: { ...mismatch, attributionAgent: "baker" } }),
      promptRow(mismatch),
      attachmentRow(mismatch),
    ];

    const readings: RowReading[] = rows.map((row: MadeUpRow): RowReading => readRow(rowLine(row)));

    for (const reading of readings) {
      expect(reading).toMatchObject({ context, unknownParts: ["agentId"] });
    }
    expect(readings).toMatchObject([{ fact: { kind: "call" } }, { fact: { initialText: null } }, {}]);
  },
);

test("a copied row belongs to the session and is the row that it was copied from, whatever kind of row it is", (): void => {
  const copies: MadeUpRow[] = CONVERSATION.map((row: MadeUpRow): MadeUpRow =>
    copiedInto("branch", { ...row, uuid: "row-7", parentUuid: "row-6" }),
  );

  const readings: RowReading[] = copies.map((row: MadeUpRow): RowReading => readRow(rowLine(row)));

  for (const reading of readings) {
    expect(reading).toMatchObject({
      context: { sessionId: SESSION_ID, uuid: "row-7", isCopy: true, parentUuid: "row-6" },
      unknownParts: [],
    });
  }
});

test("a copy with an ID of its own is reported and does not say which row its original follows", (): void => {
  const row: MadeUpRow = {
    ...copiedInto("branch", promptRow({ uuid: "row-7" })),
    uuid: "copy-7",
    parentUuid: "copy-6",
  };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    context: { sessionId: SESSION_ID, uuid: "row-7", isCopy: true, parentUuid: null },
    unknownParts: ["forkedFrom.messageUuid"],
  });
});

test.each([
  "SECRET",
  7,
  [],
  {},
  { sessionId: "SECRET" },
  { messageUuid: "SECRET" },
  { sessionId: 7, messageUuid: "SECRET" },
])(
  "a row that does not say in a readable form where it was copied from counts as its own: %o",
  (origin: unknown): void => {
    const rows: MadeUpRow[] = [promptRow(), attachmentRow()].map((row: MadeUpRow): MadeUpRow => ({
      ...row,
      sessionId: "branch",
      uuid: "row-7",
      parentUuid: "row-6",
      forkedFrom: origin,
    }));

    const readings: RowReading[] = rows.map((row: MadeUpRow): RowReading => readRow(rowLine(row)));

    for (const reading of readings) {
      expect(reading).toMatchObject({
        context: { sessionId: "branch", uuid: "row-7", isCopy: false, parentUuid: "row-6" },
        unknownParts: ["forkedFrom"],
      });
    }
    expect(JSON.stringify(readings)).not.toContain("SECRET");
  },
);

test("what a copied row says beyond the session and the row of its original is reported", (): void => {
  const row: MadeUpRow = {
    ...promptRow(),
    forkedFrom: { sessionId: SESSION_ID, messageUuid: promptRow().uuid, crust: 1 },
  };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ context: { isCopy: true }, unknownParts: ["forkedFrom.crust"] });
});

test("a system row is known by its subtype", (): void => {
  const known: RowReading = readRow(rowLine(turnDurationRow({ subtype: "informational" })));
  const command: RowReading = readRow(rowLine(localCommandRow()));
  const unknown: RowReading = readRow(rowLine(turnDurationRow({ subtype: "oven_light" })));
  const malformed: RowReading = readRow(rowLine(turnDurationRow({ subtype: 7 })));

  expect(known).toMatchObject({ outcome: "noFact", rowType: "system/informational", context: { agentId: null } });
  expect(command).toMatchObject({ outcome: "noFact", rowType: "system/local_command", context: { agentId: null } });
  expect(unknown).toEqual({ outcome: "unknownRow", rowType: "system/oven_light" });
  expect(malformed).toEqual({ outcome: "unknownRow", rowType: "system" });
});

test.each([
  "agent-name",
  "api-request-blob",
  "api-request-route",
  "api-request-shape",
  "atis-latch",
  "bridge-session",
  "call-started",
  "data-flow-records",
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

test("a row is refused when its session, its ID, its time or its folder is malformed, and for no other field", (): void => {
  const needed: string[] = ["sessionId", "uuid", "timestamp", "cwd"];
  const others: string[] = [
    "agentId",
    "isSidechain",
    "parentUuid",
    "promptId",
    "gitBranch",
    "version",
    "entrypoint",
    "sessionKind",
  ];

  const reading: RowReading = readRow(rowLine(attachmentRow(malformed(others))));

  expect(reading).toMatchObject({
    outcome: "noFact",
    context: {
      agentId: null,
      isSidechain: null,
      parentUuid: null,
      promptId: null,
      branch: null,
      version: null,
      entrypoint: null,
      sessionKind: null,
    },
  });
  expect(new Set(unknownPartsOf(reading))).toEqual(new Set(others));
  expect(unknownPartsOf(reading)).toHaveLength(others.length);
  expect((): RowReading => readRow(rowLine(attachmentRow(malformed([...needed, ...others]))))).toThrow(
    new UnreadableRowError("attachment", needed),
  );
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
    rowLine(attachmentRow({ subtype: "SECRET subtype" })),
  ];

  const readings: RowReading[] = lines.map(readRow);

  expect(readings).toMatchObject([
    { outcome: "unknownRow", rowType: "<withheld>" },
    { outcome: "unknownRow", rowType: "system/<withheld>" },
    { outcome: "unknownRow", rowType: "attachment/<withheld>" },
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

// Each of these rows is a test of its own, because they take long together on a busy machine and a test has a time limit.
test.each<NestedCase>([
  {
    place: "the usage of a call",
    row: callRow({ usage: { iterations: "NESTED" } }),
    nested: NESTED_LISTS,
    expected: { fact: { kind: "call" }, unknownParts: ["message.usage.iterations"] },
  },
  {
    place: "the message of an error of the API",
    row: apiErrorRow({ message: "NESTED" }),
    nested: NESTED_LISTS,
    expected: { fact: { kind: "apiError" }, unknownParts: [] },
  },
  {
    place: "the input of a tool call",
    row: callRow({ message: { content: [toolCallBlock({ input: "NESTED" })] } }),
    nested: NESTED_LISTS,
    expected: { fact: { kind: "call", toolCalls: [{ inputSize: null }] }, unknownParts: ["message.content[].input"] },
  },
  {
    place: "the result of a tool",
    row: toolResultRow({ toolUseResult: "NESTED" }),
    nested: NESTED_LISTS,
    expected: { fact: { kind: "toolResults" }, unknownParts: [] },
  },
  {
    place: "the content of a call",
    row: callRow({ message: { content: "NESTED" } }),
    nested: NESTED_OBJECTS,
    expected: { fact: { kind: "call" }, unknownParts: ["message.content"] },
  },
])(
  "lists or objects that are nested without end in $place are read like any other unknown part",
  ({ row, nested, expected }: NestedCase): void => {
    const line: string = rowLine(row).replace('"NESTED"', nested);

    const reading: RowReading = readRow(line);

    expect(reading).toMatchObject(expected);
  },
);

test("no text of a tool, a queued message, an attachment or a compaction leaves its row", (): void => {
  const rows: MadeUpRow[] = [
    callRow({ message: { content: [{ type: "text", text: "SECRET" }, toolCallBlock({ input: { file: "SECRET" } })] } }),
    toolResultRow({
      message: { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "SECRET" }] },
      toolUseResult: { stdout: "SECRET", agentId: "SECRET agent" },
    }),
    queuedMessageRow({ prompt: "SECRET", origin: { kind: "SECRET sender", name: "SECRET" } }),
    { ...queuedMessageRow(), rendered: "SECRET" },
    attachmentRow({ attachment: { type: "SECRET", text: "SECRET" } }),
    { ...compactionRow({ trigger: "SECRET trigger" }), content: "SECRET" },
    turnDurationRow({ subtype: "informational", content: "SECRET" }),
    localCommandRow({ content: "SECRET" }),
    forwardedPromptRow({ prompt: "SECRET", forwardedIntent: { lineage: "SECRET", source: "SECRET" } }),
  ];

  const readings: RowReading[] = rows.map((row: MadeUpRow): RowReading => readRow(rowLine(row)));

  expect(JSON.stringify(readings)).not.toContain("SECRET");
});

interface NestedCase {
  place: string;
  row: MadeUpRow;
  nested: string;
  expected: PartOfReading;
}

/** What a test of the nested parts expects of a reading, and no more of it. */
interface PartOfReading extends Pick<FactReading, "unknownParts"> {
  fact: Pick<TranscriptFact, "kind"> & { toolCalls?: Pick<ToolCall, "inputSize">[] };
}

function malformed(fields: string[]): MadeUpRow {
  return Object.fromEntries(fields.map((field: string): [string, number] => [field, 7]));
}

function unknownPartsOf(reading: RowReading): string[] {
  return reading.outcome === "unknownRow" ? [] : reading.unknownParts;
}

function errorOf(action: () => unknown): unknown {
  try {
    action();
  } catch (error: unknown) {
    return error;
  }

  throw new Error("The action was expected to fail.");
}
