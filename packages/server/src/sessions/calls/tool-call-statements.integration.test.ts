import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { FactOwner } from "../fact-owner";
import { emptyStore, ownedRowsOf, Row, rowsOf, Store } from "../history.test-helper";
import { TranscriptSection } from "../transcript-section";
import {
  aCall,
  AGENT,
  aSection,
  aToolCall,
  aToolResult,
  MAIN,
  mainOf,
  UNKNOWN,
} from "../transcript-section.test-helper";

const WHOLE_ROW: Row = {
  tool_use_id: "tool-1",
  owner: null,
  api_call_id: 1,
  name: "Agent",
  skill: null,
  input_size: 40,
  answered_at: 4300,
  is_error: 0,
  result_size: 200,
  other_result_parts: '[{"kind":"image","count":1}]',
  started_claude_agent_id: "agent-1",
};

test.each<[string, TranscriptSection[], Row]>([
  [
    "in one section",
    [aSection({ calls: [aCall({ turn: null })], toolCalls: [aToolCall()], toolResults: [aToolResult()] })],
    {},
  ],
  ["the tool call first", [toolCallOf(MAIN), resultFor(MAIN)], {}],
  ["the result first", [resultFor(MAIN), toolCallOf(MAIN)], {}],
  ["the result first, of the unknown agent", [resultFor(UNKNOWN), toolCallOf(MAIN)], {}],
  ["the result last, of the unknown agent", [toolCallOf(MAIN), resultFor(UNKNOWN)], {}],
  ["the result first, of another session", [resultFor(mainOf("session-2")), toolCallOf(MAIN)], {}],
  ["the result last, of another session", [toolCallOf(MAIN), resultFor(mainOf("session-2"))], {}],
  ["the result first, for a call in doubt", [resultFor(MAIN), toolCallOf(UNKNOWN)], { owner: "<unknown>" }],
  ["the result last, for a call in doubt", [toolCallOf(UNKNOWN), resultFor(MAIN)], { owner: "<unknown>" }],
])(
  "a tool call and its result are one row, which belongs to whoever owns the call, with %s",
  (_case: string, sections: TranscriptSection[], expectedChanges: Row): void => {
    const rows: Row[] = toolCallsAfterSaving(sections);

    expect(rows).toEqual([{ ...WHOLE_ROW, ...expectedChanges }]);
  },
);

test.each<[string, TranscriptSection[], string | null]>([
  ["the first owner that is known", [resultFor(MAIN), resultFor(AGENT)], null],
  ["a known owner that comes after the unknown agent", [resultFor(UNKNOWN), resultFor(AGENT)], "agent-1"],
  ["a known owner that came before the unknown agent", [resultFor(AGENT), resultFor(UNKNOWN)], "agent-1"],
  ["the unknown agent, and not another session", [resultFor(UNKNOWN), resultFor(mainOf("session-2"))], "<unknown>"],
  [
    "a known owner, also when an earlier result comes last",
    [resultFor(UNKNOWN), resultFor(AGENT, new Date(1))],
    "agent-1",
  ],
])(
  "a result whose tool call was never saved belongs to %s",
  (_case: string, sections: TranscriptSection[], expected: string | null): void => {
    const rows: Row[] = toolCallsAfterSaving(sections);

    expect(rows).toEqual([expect.objectContaining({ owner: expected, api_call_id: null, answered_at: 4300 })]);
  },
);

test("a tool call goes over with its call when the owner of the call becomes known", (): void => {
  const rows: Row[] = toolCallsAfterSaving([toolCallOf(UNKNOWN), resultFor(UNKNOWN), toolCallOf(MAIN)]);

  expect(rows).toEqual([WHOLE_ROW]);
});

test("a tool call that is read again is replaced as a whole, and its result stays", (): void => {
  const rows: Row[] = toolCallsAfterSaving([
    toolCallOf(MAIN),
    resultFor(MAIN),
    aSection({
      calls: [aCall({ messageId: "message-2", turn: null })],
      toolCalls: [aToolCall({ messageId: "message-2", name: null, skill: "bakery:knead", inputSize: null })],
    }),
  ]);

  expect(rows).toEqual([{ ...WHOLE_ROW, api_call_id: 2, name: null, skill: "bakery:knead", input_size: null }]);
});

test.each<[string, number, Row]>([
  ["a later time", 4301, { answered_at: 4301 }],
  ["the same time", 4300, { answered_at: 4300 }],
])("a result is replaced as a whole by one with %s", (_case: string, time: number, expectedChanges: Row): void => {
  const again: TranscriptSection = aSection({
    toolResults: [
      aToolResult({ time: new Date(time), isError: true, textSize: null, otherParts: [], startedAgentId: null }),
    ],
  });

  const rows: Row[] = toolCallsAfterSaving([toolCallOf(MAIN), resultFor(MAIN), again]);

  expect(rows).toEqual([
    {
      ...WHOLE_ROW,
      is_error: 1,
      result_size: null,
      other_result_parts: "[]",
      started_claude_agent_id: null,
      ...expectedChanges,
    },
  ]);
});

test("an earlier result does not replace a later one", (): void => {
  const earlier: TranscriptSection = aSection({ toolResults: [aToolResult({ time: new Date(4299), isError: true })] });

  const rows: Row[] = toolCallsAfterSaving([toolCallOf(MAIN), resultFor(MAIN), earlier]);

  expect(rows).toEqual([WHOLE_ROW]);
});

test("a tool call whose call was never saved is left out", (): void => {
  const rows: Row[] = toolCallsAfterSaving([aSection({ toolCalls: [aToolCall()] })]);

  expect(rows).toEqual([]);
});

test.each<[string, FactOwner, number | null]>([
  ["the owner of the tool call", MAIN, 9000],
  ["nobody else", mainOf("session-1b"), 4000],
])("a result makes %s active", (_case: string, owner: FactOwner, expected: number | null): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(toolCallOf(MAIN));

  repository.save(resultFor(owner, new Date(9000)));

  expect(rowsOf(database, "agent")[0]).toMatchObject({ claude_agent_id: null, last_active_at: expected });
  expect(
    rowsOf(database, "agent")
      .slice(1)
      .every((agent: Row): boolean => agent.last_active_at === null),
  ).toBe(true);
});

test("the agents that a tool call started are found through the index", (): void => {
  const { database }: { database: DatabaseSync } = emptyStore();

  const plan: Row[] = database
    .prepare("EXPLAIN QUERY PLAN SELECT agent_id FROM tool_call WHERE started_claude_agent_id = ?")
    .all("agent-1");

  expect(plan).toEqual([
    expect.objectContaining({
      detail: "SEARCH tool_call USING INDEX tool_call_by_started_agent (started_claude_agent_id=?)",
    }),
  ]);
});

function toolCallsAfterSaving(sections: TranscriptSection[]): Row[] {
  const { database, repository }: Store = emptyStore();
  for (const section of sections) {
    repository.save(section);
  }

  return ownedRowsOf(database, "tool_call");
}

function toolCallOf(owner: FactOwner): TranscriptSection {
  return aSection({ calls: [aCall({ owner, turn: null })], toolCalls: [aToolCall()] });
}

function resultFor(owner: FactOwner, time: Date = new Date(4300)): TranscriptSection {
  return aSection({ toolResults: [aToolResult({ owner, time })] });
}
