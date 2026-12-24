import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { AGENT_ID, fieldsNamed, MadeUpRow, rowLine, toolResultRow, writtenByAgent } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("the result of a tool says which call it answers and how long its text is", (): void => {
  const row: MadeUpRow = toolResultRow({ ...messageWith([toolResult()]), promptId: "prompt-7" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", context: { promptId: "prompt-7" }, unknownParts: [] });
  expect(reading).toHaveProperty("fact", {
    kind: "toolResults",
    results: [{ toolUseId: "toolu_1", isError: false, textSize: 8, otherParts: [], startedAgentId: null }],
  });
});

test.each([
  [true, true],
  [false, false],
  [undefined, false],
  [null, false],
])("a result whose is_error is %s has the error %s", (is_error: boolean | null | undefined, isError: boolean): void => {
  const row: MadeUpRow = toolResultRow(messageWith([toolResult({ is_error })]));

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { results: [{ isError }] }, unknownParts: [] });
});

test("the text parts of a result are measured together, and its other parts are counted by their kind", (): void => {
  const content: MadeUpRow[] = [
    { type: "text", text: "12 rolls" },
    { type: "image", source: { data: "a".repeat(1000) } },
    { type: "tool_reference", tool_name: "Read" },
    { type: "text", text: "é" },
    { type: "image", text: "not measured" },
    { type: "SECRET kind" },
  ];
  const row: MadeUpRow = toolResultRow(messageWith([toolResult({ content })]));

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toHaveProperty("fact.results.0.textSize", 9);
  expect(reading).toHaveProperty("fact.results.0.otherParts", [
    { kind: "image", count: 2 },
    { kind: "tool_reference", count: 1 },
    { kind: "<withheld>", count: 1 },
  ]);
  expect(reading).toMatchObject({ unknownParts: ["message.content[].content[].type"] });
});

test("a text part without a text adds nothing to the size of a result and is reported", (): void => {
  const row: MadeUpRow = toolResultRow(
    messageWith([toolResult({ content: [{ type: "text" }, { type: "text", text: "12 rolls" }] })]),
  );

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { results: [{ textSize: 8 }] },
    unknownParts: ["message.content[].content[].text"],
  });
});

test("a row with several results gives each of them, and other blocks beside them are no results and are reported", (): void => {
  const row: MadeUpRow = toolResultRow(
    messageWith([
      { type: "text", text: "Two answers." },
      toolResult(),
      toolResult({ tool_use_id: "toolu_2", content: "" }),
    ]),
  );

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: {
      results: [
        { toolUseId: "toolu_1", textSize: 8 },
        { toolUseId: "toolu_2", textSize: 0 },
      ],
    },
    unknownParts: ["message.content[].type"],
  });
});

test.each([undefined, null])(
  "a result whose content is %s has no size, and the content is reported as unknown",
  (content: undefined | null): void => {
    const row: MadeUpRow = toolResultRow(messageWith([toolResult({ content })]));

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { results: [{ textSize: null, otherParts: [] }] },
      unknownParts: ["message.content[].content"],
    });
  },
);

test("the result of a tool that started an agent names the agent and, by its context, the parent", (): void => {
  const ofMain: MadeUpRow = toolResultRow({ toolUseResult: { agentId: "a7", prompt: "SECRET" } });

  const readings: RowReading[] = [ofMain, writtenByAgent(ofMain)].map((row: MadeUpRow): RowReading =>
    readRow(rowLine(row)),
  );

  expect(readings).toMatchObject([
    { context: { agentId: null }, fact: { results: [{ startedAgentId: "a7" }] }, unknownParts: [] },
    { context: { agentId: AGENT_ID }, fact: { results: [{ startedAgentId: "a7" }] }, unknownParts: [] },
  ]);
  expect(JSON.stringify(readings)).not.toContain("SECRET");
});

test.each([undefined, null, "The oven is closed.", [{ agentId: "a7" }], {}, { agentId: null }])(
  "a result that is recorded as %o started no agent",
  (toolUseResult: unknown): void => {
    const row: MadeUpRow = toolResultRow({ toolUseResult });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { results: [{ startedAgentId: null }] }, unknownParts: [] });
  },
);

test.each(["SECRET agent", 7, ""])(
  "an ID of a started agent that looks like none is reported as unknown and not carried on: %o",
  (agentId: unknown): void => {
    const row: MadeUpRow = toolResultRow({ toolUseResult: { agentId } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { results: [{ startedAgentId: null }] },
      unknownParts: ["toolUseResult"],
    });
    expect(JSON.stringify(reading)).not.toContain("SECRET");
  },
);

test("a started agent is reported as unknown when the row answers several calls, because it does not say which", (): void => {
  const row: MadeUpRow = toolResultRow({
    ...messageWith([toolResult(), toolResult({ tool_use_id: "toolu_2" })]),
    toolUseResult: { agentId: "a7" },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { results: [{ startedAgentId: null }, { startedAgentId: null }] },
    unknownParts: ["toolUseResult"],
  });
});

test("a started agent is not given to a result with an unknown block beside it, which may answer the call that started it", (): void => {
  const row: MadeUpRow = toolResultRow({
    ...messageWith([toolResult(), { type: "new_result", tool_use_id: "toolu_2" }]),
    toolUseResult: { agentId: "a7" },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { results: [{ toolUseId: "toolu_1", startedAgentId: null }] },
    unknownParts: ["message.content[].type", "toolUseResult"],
  });
});

test("the fields that only some results have are known, and others are reported by their path", (): void => {
  const known: MadeUpRow = toolResultRow(
    fieldsNamed(
      "mcpMeta",
      "sandboxed",
      "serverClassifierContext",
      "slug",
      "toolCallEnded",
      "toolDenialBeforeRun",
      "toolDenialKind",
      "toolEndsTurn",
      "toolRefusal",
      "toolResultFileRefusal",
      "toolResultParts",
      "toolResultRemedy",
      "toolResultWriteKind",
    ),
  );
  const unknown: MadeUpRow = toolResultRow({
    message: { role: "user", content: [toolResult()], crust: 1 },
    ovenLight: "on",
  });

  const readings: RowReading[] = [readRow(rowLine(known)), readRow(rowLine(unknown))];

  expect(readings).toMatchObject([
    { outcome: "fact", unknownParts: [] },
    { outcome: "fact", unknownParts: ["message.crust", "ovenLight"] },
  ]);
});

test.each([
  ["no ID of its call", { tool_use_id: undefined }, "message.content[].tool_use_id"],
  ["an ID that is no text", { tool_use_id: 7 }, "message.content[].tool_use_id"],
  ["content that is neither text nor blocks", { content: 7 }, "message.content[].content"],
  ["a block without a type", { content: [{ text: "SECRET" }] }, "message.content[].content"],
  ["an error that is neither true nor false", { is_error: "SECRET" }, "message.content[].is_error"],
])(
  "a result with %s is refused, and the error names the field once",
  (_reason: string, changes: MadeUpRow, field: string): void => {
    const line: string = rowLine(toolResultRow(messageWith([toolResult(changes), toolResult(changes)])));

    expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("user", [field]));
  },
);

function messageWith(content: MadeUpRow[]): MadeUpRow {
  return { message: { role: "user", content } };
}

function toolResult(changes: MadeUpRow = {}): MadeUpRow {
  return { type: "tool_result", tool_use_id: "toolu_1", content: "12 rolls", is_error: false, ...changes };
}
