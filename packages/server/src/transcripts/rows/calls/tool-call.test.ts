import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { callRow, MadeUpRow, rowLine, toolCallBlock } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";

test("a call says which tools it asks for and how long their inputs are", (): void => {
  const row: MadeUpRow = callRow({
    message: {
      content: [
        { type: "thinking", thinking: "Rolls first." },
        { type: "text", text: "I count them." },
        toolCallBlock({ id: "toolu_7", name: "mcp__bakery__count", input: { a: "é\n" } }),
        toolCallBlock({ id: "toolu_8", name: "Read", input: {} }),
      ],
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact.toolCalls", [
    { toolUseId: "toolu_7", name: "mcp__bakery__count", skill: null, inputSize: '{"a":"é\\n"}'.length },
    { toolUseId: "toolu_8", name: "Read", skill: null, inputSize: 2 },
  ]);
});

test("a call of the tool Skill names the skill, and no other tool does", (): void => {
  const input: MadeUpRow = { skill: "bakery:knead", args: "SECRET" };
  const row: MadeUpRow = callRow({
    message: { content: [toolCallBlock({ name: "Skill", input }), toolCallBlock({ name: "Read", input })] },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { toolCalls: [{ skill: "bakery:knead" }, { skill: null }] },
    unknownParts: [],
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("the names of a tool and of a skill are withheld and reported when they look like none", (): void => {
  const row: MadeUpRow = callRow({
    message: {
      content: [
        toolCallBlock({ name: "SECRET:tool" }),
        toolCallBlock({ name: "Skill", input: { skill: "SECRET skill" } }),
      ],
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { toolCalls: [{ name: "<withheld>" }, { skill: "<withheld>" }] },
    unknownParts: ["message.content[].name", "message.content[].input"],
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test.each([
  ["no name", { name: undefined }, { name: null, inputSize: 25 }, "message.content[].name"],
  ["a name that is no text", { name: 7 }, { name: null, inputSize: 25 }, "message.content[].name"],
  ["no input", { input: undefined }, { name: "Bash", inputSize: null }, "message.content[].input"],
  ["a skill without a name", { name: "Skill" }, { skill: null, inputSize: 25 }, "message.content[].input"],
  [
    "a skill whose name is no text",
    { name: "Skill", input: { skill: 7 } },
    { skill: null, inputSize: 11 },
    "message.content[].input",
  ],
])(
  "a tool call with %s is read, and what is missing is reported as unknown",
  (_reason: string, changes: MadeUpRow, toolCall: MadeUpRow, unknownPart: string): void => {
    const row: MadeUpRow = callRow({ message: { content: [toolCallBlock(changes)] } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { toolCalls: [toolCall] }, unknownParts: [unknownPart] });
  },
);

test.each([
  ["no content", undefined, "message.content"],
  ["a text as its content", "SECRET", "message.content"],
  ["a tool call without an ID", [toolCallBlock({ id: undefined })], "message.content[].id"],
  ["a tool call whose ID is no text", [toolCallBlock({ id: 7 })], "message.content[].id"],
  ["a new type of block", [{ type: "SECRET" }], "message.content[].type"],
  ["blocks without a type", [{ id: "SECRET" }, "SECRET"], "message.content[].type"],
])(
  "a call with %s keeps its tokens, and the content is reported once and never puts its price in doubt",
  (_reason: string, content: unknown, unknownPart: string): void => {
    const row: MadeUpRow = callRow({ message: { content } });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { kind: "call", tokens: { uncachedInput: 1000 }, toolCalls: [], unknownUsageParts: [] },
      unknownParts: [unknownPart],
    });
    expect(JSON.stringify(reading)).not.toContain("SECRET");
  },
);
