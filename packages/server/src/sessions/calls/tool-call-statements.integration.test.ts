import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { FactOwner } from "../fact-owner";
import { emptyStore, ownedRowsOf, parentOf, Row, rowsOf, Store } from "../history.test-helper";
import { TranscriptSection } from "../transcript-section";
import {
  aCall,
  AGENT,
  aSection,
  aStart,
  aToolCall,
  aToolResult,
  MAIN,
  mainOf,
  UNKNOWN,
  unknownOf,
} from "../transcript-section.test-helper";
import { ApiCall } from "./api-call";
import { ToolCall } from "./tool-call";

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

test.each<[string, TranscriptSection[]]>([
  ["the row in doubt first", [toolCallOf(UNKNOWN), anotherRowOfTheCall(MAIN)]],
  ["the row in doubt last", [anotherRowOfTheCall(MAIN), toolCallOf(UNKNOWN)]],
  ["both in one section, the row in doubt first", [bothRowsOfTheCall(UNKNOWN, MAIN)]],
  ["both in one section, the row in doubt last", [bothRowsOfTheCall(MAIN, UNKNOWN)]],
])(
  "a tool call belongs to the known owner of its call, also when only the row in doubt holds it, with %s",
  (_case: string, sections: TranscriptSection[]): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ agentId: "agent-1", starts: [aStart({ owner: AGENT })] }));

    for (const section of [...sections, resultFor(MAIN, new Date(9000))]) {
      repository.save(section);
    }

    expect(ownedRowsOf(database, "tool_call")).toEqual([{ ...WHOLE_ROW, answered_at: 9000 }]);
    expect(ownedRowsOf(database, "api_call")).toEqual([expect.objectContaining({ owner: null })]);
    expect(parentOf(database, "session-1", "agent-1")).toEqual({ parent: null });
    expect(rowsOf(database, "agent")).toContainEqual(
      expect.objectContaining({ claude_agent_id: null, last_active_at: 9000 }),
    );
  },
);

test("a call that goes over takes only its own tool calls along", (): void => {
  const otherSession: FactOwner = unknownOf("session-2");
  const inDoubt: TranscriptSection = aSection({
    calls: [
      aCall({ owner: UNKNOWN, turn: null }),
      aCall({ owner: UNKNOWN, messageId: "message-2", turn: null }),
      aCall({ owner: otherSession, messageId: "message-3", turn: null }),
    ],
    toolCalls: [
      aToolCall(),
      aToolCall({ messageId: "message-2", toolUseId: "tool-2" }),
      aToolCall({ messageId: "message-3", toolUseId: "tool-3" }),
    ],
    toolResults: [aToolResult({ owner: UNKNOWN, toolUseId: "tool-4" })],
  });

  const rows: Row[] = toolCallsAfterSaving([inDoubt, anotherRowOfTheCall(AGENT)]);

  expect(rows.map((row: Row): unknown => row.owner)).toEqual(["agent-1", "<unknown>", "<unknown>", "<unknown>"]);
});

test("the calls of two sessions that go over in one section take their tool calls along", (): void => {
  const inDoubt: TranscriptSection = aSection({
    calls: [
      aCall({ owner: UNKNOWN, turn: null }),
      aCall({ owner: unknownOf("session-2"), messageId: "message-2", turn: null }),
    ],
    toolCalls: [aToolCall(), aToolCall({ messageId: "message-2", toolUseId: "tool-2" })],
  });
  const certain: TranscriptSection = aSection({
    calls: [aCall({ turn: null }), aCall({ owner: mainOf("session-2"), messageId: "message-2", turn: null })],
  });

  const rows: Row[] = toolCallsAfterSaving([inDoubt, certain]);

  expect(rows.map((row: Row): unknown => row.owner)).toEqual([null, null]);
});

test.each<[string, TranscriptSection, number]>([
  ["a call whose owner was known before", anotherRowOfTheCall(MAIN, "message-2"), 0],
  ["a call that stays in doubt", anotherRowOfTheCall(UNKNOWN), 0],
  ["a call that goes over", anotherRowOfTheCall(MAIN), 1],
])(
  "the tool calls that are there are gone through only when a call goes over, with %s",
  (_case: string, section: TranscriptSection, expected: number): void => {
    const calls: ApiCall[] = [aCall({ owner: UNKNOWN, turn: null }), aCall({ messageId: "message-2", turn: null })];
    const toolCalls: ToolCall[] = [aToolCall(), aToolCall({ messageId: "message-2", toolUseId: "tool-2" })];

    const writtenRows: number = rowsWrittenBy(section, aSection({ calls, toolCalls }));
    const writtenWithoutToolCalls: number = rowsWrittenBy(section, aSection({ calls }));

    // Going through them writes each row in doubt, also when its owner stays the same.
    expect(writtenRows - writtenWithoutToolCalls).toBe(expected);
  },
);

test.each<[string, FactOwner]>([
  ["another agent", AGENT],
  ["the unknown agent", UNKNOWN],
  ["another session", mainOf("session-2")],
])(
  "a second call with a tool call of the same ID leaves the first one whole, when it is a call of %s",
  (_case: string, owner: FactOwner): void => {
    const second: TranscriptSection = aSection({
      calls: [aCall({ owner, messageId: "message-2", turn: null })],
      toolCalls: [aToolCall({ messageId: "message-2", name: "Bash", inputSize: 1 })],
    });

    const rows: Row[] = toolCallsAfterSaving([toolCallOf(MAIN), resultFor(MAIN), second]);

    expect(rows).toEqual([WHOLE_ROW]);
  },
);

test("a result of another session does not answer a tool call, and its own result still does", (): void => {
  const foreign: TranscriptSection = aSection({
    toolResults: [aToolResult({ owner: mainOf("session-2"), time: new Date(9000), isError: true, textSize: 1 })],
  });

  const afterTheForeignOne: Row[] = toolCallsAfterSaving([toolCallOf(MAIN), foreign]);
  const withItsOwnLast: Row[] = toolCallsAfterSaving([toolCallOf(MAIN), foreign, resultFor(MAIN)]);
  const withItsOwnFirst: Row[] = toolCallsAfterSaving([toolCallOf(MAIN), resultFor(MAIN), foreign]);

  expect(afterTheForeignOne).toEqual([
    {
      ...WHOLE_ROW,
      answered_at: null,
      is_error: null,
      result_size: null,
      other_result_parts: null,
      started_claude_agent_id: null,
    },
  ]);
  expect(withItsOwnLast).toEqual([WHOLE_ROW]);
  expect(withItsOwnFirst).toEqual([WHOLE_ROW]);
});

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

test.each<[string, FactOwner, Record<string, unknown>]>([
  ["the owner of the tool call", MAIN, { "session-1/null": 9000 }],
  ["another agent that it was handed to", AGENT, { "session-1/null": 4000, "session-1/agent-1": 9000 }],
  ["the unknown agent that it was handed to", UNKNOWN, { "session-1/null": 4000, "session-1/<unknown>": 9000 }],
  [
    "nobody, when it is one of another session",
    mainOf("session-2"),
    { "session-1/null": 4000, "session-2/null": null },
  ],
])("a result makes active %s", (_case: string, owner: FactOwner, expected: Record<string, unknown>): void => {
  const activity: Record<string, unknown> = activityAfterSaving([toolCallOf(MAIN), resultFor(owner, new Date(9000))]);

  expect(activity).toEqual(expected);
});

test.each<[string, FactOwner, string]>([
  ["the owner of the call", MAIN, "session-1/null"],
  ["another agent", AGENT, "session-1/agent-1"],
  ["the unknown agent", UNKNOWN, "session-1/<unknown>"],
])(
  "a result handed to %s makes it active in every order of the result and the two rows of the call",
  (_case: string, owner: FactOwner, name: string): void => {
    const doubtful: TranscriptSection = toolCallOf(UNKNOWN);
    const certain: TranscriptSection = anotherRowOfTheCall(MAIN);
    const result: TranscriptSection = resultFor(owner, new Date(9000));

    const lastActivities: unknown[] = [
      [doubtful, result, certain],
      [doubtful, certain, result],
      [certain, doubtful, result],
      [certain, result, doubtful],
      [result, doubtful, certain],
      [result, certain, doubtful],
    ].map((sections: TranscriptSection[]): unknown => activityAfterSaving(sections)[name]);

    expect(lastActivities).toEqual([9000, 9000, 9000, 9000, 9000, 9000]);
  },
);

test("a result that is too early to hold, but takes the row over from the unknown agent, makes its owner active", (): void => {
  const activity: Record<string, unknown> = activityAfterSaving([resultFor(UNKNOWN), resultFor(AGENT, new Date(1))]);

  expect(activity).toEqual({ "session-1/null": null, "session-1/<unknown>": 4300, "session-1/agent-1": 1 });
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

/** Saves the sections and tells when each agent was last active, by its session and its ID. */
function activityAfterSaving(sections: TranscriptSection[]): Record<string, unknown> {
  const { database, repository }: Store = emptyStore();
  for (const section of sections) {
    repository.save(section);
  }

  return Object.fromEntries(
    database
      .prepare(
        "SELECT claude_session_id, claude_agent_id, last_active_at FROM agent JOIN session ON session.id = session_id",
      )
      .all()
      .map((agent: Row): [string, unknown] => [
        `${String(agent.claude_session_id)}/${String(agent.claude_agent_id)}`,
        agent.last_active_at,
      ]),
  );
}

/** Counts the rows that saving a section writes into a history that holds an earlier one. */
function rowsWrittenBy(section: TranscriptSection, earlier: TranscriptSection): number {
  const { database, repository }: Store = emptyStore();
  const totalChanges = (): number => Number(database.prepare("SELECT total_changes() AS count").get()?.count);
  repository.save(earlier);
  const changesBefore: number = totalChanges();

  repository.save(section);

  return totalChanges() - changesBefore;
}

function toolCallOf(owner: FactOwner): TranscriptSection {
  return aSection({ calls: [aCall({ owner, turn: null })], toolCalls: [aToolCall()] });
}

/** A row of the same call that holds another block, and not the tool call. */
function anotherRowOfTheCall(owner: FactOwner, messageId: string = "message-1"): TranscriptSection {
  return aSection({ calls: [aCall({ owner, messageId, turn: null })] });
}

function bothRowsOfTheCall(first: FactOwner, second: FactOwner): TranscriptSection {
  return aSection({
    calls: [aCall({ owner: first, turn: null }), aCall({ owner: second, turn: null })],
    toolCalls: [aToolCall()],
  });
}

function resultFor(owner: FactOwner, time: Date = new Date(4300)): TranscriptSection {
  return aSection({ toolResults: [aToolResult({ owner, time })] });
}
