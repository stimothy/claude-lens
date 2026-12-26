import { expect, test } from "vitest";

import { readRow } from "../read-row";
import {
  agentPromptRow,
  compactionSummaryRow,
  fieldsNamed,
  MadeUpRow,
  promptRow,
  rowLine,
  writtenByAgent,
} from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("the prompt that starts the first turn of the main conversation is read with its text", (): void => {
  const row: MadeUpRow = promptRow({ promptId: "prompt-7", message: { role: "user", content: "Bake bread." } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", context: { promptId: "prompt-7" }, unknownParts: [] });
  expect(reading).toHaveProperty("fact", {
    kind: "prompt",
    turnPosition: { turnIndex: 1, promptIndex: 1 },
    isCompactionSummary: false,
    origin: "human",
    promptSource: "typed",
    rowSource: null,
    initialText: "Bake bread.",
  });
});

test("the text of a first prompt is what its text blocks say, and other blocks and missing texts are reported", (): void => {
  const content: MadeUpRow[] = [
    { type: "text", text: "Bake this." },
    { type: "image", source: {}, text: "SECRET" },
    { type: "text" },
    { type: "text", text: "Twice." },
  ];
  const row: MadeUpRow = promptRow({ message: { role: "user", content } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toHaveProperty("fact.initialText", "Bake this.\n\nTwice.");
  expect(reading).toHaveProperty("unknownParts", ["message.content[].type", "message.content[].text"]);
});

test.each([
  ["does not say whether it is of an agent", { isSidechain: undefined }, "isSidechain"],
  ["says it in an unexpected form", { isSidechain: "false" }, "isSidechain"],
  ["names an agent in an unexpected form", { agentId: 7 }, "agentId"],
])(
  "a first prompt whose row %s is read without its text",
  (_reason: string, changes: MadeUpRow, part: string): void => {
    const row: MadeUpRow = promptRow({ ...changes, message: { role: "user", content: "SECRET" } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { turnPosition: { turnIndex: 1 }, initialText: null },
      unknownParts: [part],
    });
    expect(JSON.stringify(reading)).not.toContain("SECRET");
  },
);

test("a prompt of a later turn says which turn and who sent it, but not its text", (): void => {
  const row: MadeUpRow = promptRow({
    origin: { kind: "peer", name: "SECRET", body: "SECRET" },
    promptSource: "system",
    turnPosition: { turnIndex: 2, promptIndex: 1 },
    message: { role: "user", content: "SECRET" },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { turnPosition: { turnIndex: 2, promptIndex: 1 }, origin: "peer", promptSource: "system", initialText: null },
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("a prompt that arrives during a turn starts none", (): void => {
  const row: MadeUpRow = promptRow({
    origin: { kind: "task-notification" },
    turnPosition: undefined,
    turnOrigin: undefined,
    turnPromptId: undefined,
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { turnPosition: null, isCompactionSummary: false, origin: "task-notification", initialText: null },
  });
});

test("a prompt whose turn, origin and source are null is read like one that does not name them", (): void => {
  const row: MadeUpRow = promptRow({ origin: null, turnOrigin: null, turnPosition: null, promptSource: null });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { turnPosition: null, origin: null, promptSource: null }, unknownParts: [] });
});

test("the fields that only some prompts have are known", (): void => {
  const row: MadeUpRow = promptRow(
    fieldsNamed(
      "acceptedSuggestion",
      "interruptedBySystem",
      "interruptedMessageId",
      "invokedSkill",
      "isMeta",
      "joinedNoticeLengths",
      "joinedNoticeOwn",
      "joinedNoticeRunIds",
      "queuePriority",
      "queueSkipAttachments",
      "queueSkipSlashCommands",
      "queueTranscriptOnly",
      "reportPointer",
      "resultEndsInWaitingNote",
      "sentAtMs",
      "shownAs",
      "sourceToolUseID",
      "summarizedTurnPromptUuids",
      "turnCompanion",
    ),
  );

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
});

test("a prompt without an origin of its own has the origin of the turn that it starts", (): void => {
  const row: MadeUpRow = promptRow({ origin: undefined, rowSource: "local", turnOrigin: "system" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { origin: "system", rowSource: "local" } });
});

test("the words of a prompt about its origin and its source are withheld and reported when they look like no name", (): void => {
  const row: MadeUpRow = promptRow({
    origin: { kind: "SECRET origin" },
    turnOrigin: "SECRET turn",
    promptSource: "SECRET source",
    rowSource: "SECRET writer",
  });

  const readings: RowReading[] = [row, { ...row, origin: undefined }].map((changed: MadeUpRow): RowReading => {
    return readRow(rowLine(changed));
  });

  const withheld: MadeUpRow = { origin: "<withheld>", promptSource: "<withheld>", rowSource: "<withheld>" };
  expect(readings).toMatchObject([
    { fact: withheld, unknownParts: ["origin", "promptSource", "rowSource"] },
    { fact: withheld, unknownParts: ["turnOrigin", "promptSource", "rowSource"] },
  ]);
  expect(JSON.stringify(readings)).not.toContain("SECRET");
});

test("the summary after a compaction starts no turn, although its row names one", (): void => {
  const row: MadeUpRow = compactionSummaryRow({
    turnPosition: { turnIndex: 1, promptIndex: 1 },
    turnOrigin: "SECRET turn",
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { isCompactionSummary: true, turnPosition: null, origin: null, initialText: null },
    unknownParts: [],
  });
});

test("the first prompt of an agent is read without its text", (): void => {
  const row: MadeUpRow = agentPromptRow();

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    context: { parentUuid: null },
    fact: { turnPosition: null, origin: null, rowSource: "recorded", initialText: null },
    unknownParts: [],
  });
});

test("an agent's prompt never hands on its text, even when it names the first turn", (): void => {
  const row: MadeUpRow = writtenByAgent(promptRow());

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", fact: { initialText: null } });
});

test("unknown fields of a prompt and its message are reported by their path", (): void => {
  const row: MadeUpRow = promptRow({ ovenLight: "on", message: { role: "user", content: "Bake.", crust: 1 } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ unknownParts: ["message.crust", "ovenLight"] });
});

test.each([
  ["no message", { message: undefined }, "message"],
  ["no content", { message: { role: "user" } }, "message.content"],
  ["content that is neither text nor blocks", { message: { content: 7 } }, "message.content"],
  ["a block without a type", { message: { content: [{ text: "Bake." }] } }, "message.content"],
  ["a block whose text is no text", { message: { content: [{ type: "text", text: 7 }] } }, "message.content"],
  ["an origin that is no object", { origin: "human" }, "origin"],
  ["an origin without a kind", { origin: {} }, "origin.kind"],
  ["a turn without its number", { turnPosition: { promptIndex: 1 } }, "turnPosition.turnIndex"],
  [
    "a turn whose number no conversation reaches",
    { turnPosition: { turnIndex: 1_000_001, promptIndex: 1 } },
    "turnPosition.turnIndex",
  ],
  ["a turn without the number of prompts", { turnPosition: { turnIndex: 1 } }, "turnPosition.promptIndex"],
])("a prompt with %s is refused", (_reason: string, changes: MadeUpRow, field: string): void => {
  const line: string = rowLine(promptRow(changes));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("user", [field]));
});

test("the greatest number that a turn may have is read", (): void => {
  const row: MadeUpRow = promptRow({ turnPosition: { turnIndex: 1_000_000, promptIndex: 1 } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toHaveProperty("fact.turnPosition.turnIndex", 1_000_000);
});

test("a prompt is refused when any of the fields that say what it is is malformed", (): void => {
  const line: string = rowLine(
    promptRow({
      isCompactSummary: "yes",
      origin: { kind: 7 },
      promptSource: 7,
      rowSource: 7,
      turnOrigin: 7,
      turnPosition: { turnIndex: -1, promptIndex: -1 },
    }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("user", [
      "isCompactSummary",
      "origin.kind",
      "promptSource",
      "rowSource",
      "turnOrigin",
      "turnPosition.turnIndex",
      "turnPosition.promptIndex",
    ]),
  );
});
