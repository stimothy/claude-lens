import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { FactOwner } from "../fact-owner";
import { contentsOf, emptyStore, Row, rowsOf, Store } from "../history.test-helper";
import {
  aCall,
  AGENT,
  agentOf,
  anAgentFile,
  aSection,
  aStart,
  aToolCall,
  aToolResult,
  aTurn,
  MAIN,
  UNKNOWN,
} from "../transcript-section.test-helper";
import { AgentFile, AgentStart } from "./agent-start";

// The parent of agent-1, as docs/design/0009-session-store.md describes how to find it.
const FIND_PARENT = `
  SELECT parent.id IS NOT NULL AS is_known, parent.claude_agent_id AS parent
  FROM agent AS child
  LEFT JOIN tool_call ON tool_call.name = 'Agent' AND (
    tool_call.tool_use_id = child.started_by_tool_use_id
    OR (child.started_by_tool_use_id IS NULL AND tool_call.started_claude_agent_id = child.claude_agent_id)
  )
  LEFT JOIN agent AS parent ON parent.id = tool_call.agent_id AND parent.claude_agent_id IS NOT '<unknown>'
  WHERE child.claude_agent_id = 'agent-1'
`;

const MAIN_IS_PARENT: Row = { is_known: 1, parent: null };
const NOT_KNOWN: Row = { is_known: 0, parent: null };

test.each([
  ["an earlier start", [anotherStart(999)], anotherStart(999)],
  ["the same start, read again", [anotherStart(1000)], anotherStart(1000)],
  ["a later start", [anotherStart(1001)], aStart()],
  ["no start", [], aStart()],
])(
  "an agent keeps its earliest start when it comes with %s",
  (_case: string, starts: AgentStart[], expected: AgentStart): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ starts: [aStart()] }));

    repository.save(aSection({ starts }));

    expect(rowsOf(database, "agent")).toEqual([
      expect.objectContaining({
        started_at: expected.time.getTime(),
        start_folder: expected.folder,
        start_branch: expected.branch,
        claude_version: expected.version,
        entrypoint: expected.entrypoint,
        session_kind: expected.sessionKind,
      }),
    ]);
  },
);

test("an agent that is read before the main conversation gives it neither its start nor its turns", (): void => {
  const { database, repository }: Store = emptyStore();
  const start: AgentStart = aStart({ owner: AGENT, folder: "/made-up/kitchen" });
  repository.save(aSection({ agentId: "agent-1", starts: [start], turns: [aTurn({ owner: AGENT })] }));

  repository.save(aSection({ starts: [aStart()], turns: [aTurn()] }));

  expect(rowsOf(database, "session")).toHaveLength(1);
  expect(rowsOf(database, "agent")).toEqual([
    expect.objectContaining({ id: 1, claude_agent_id: "agent-1", start_folder: "/made-up/kitchen" }),
    expect.objectContaining({ id: 2, claude_agent_id: null, start_folder: "/made-up/bakery" }),
  ]);
  expect(rowsOf(database, "turn").map((turn: Row): unknown => turn.agent_id)).toEqual([1, 2]);
});

test("an agent is one agent in every section of its session, and another one in another session", (): void => {
  const { database, repository }: Store = emptyStore();

  repository.save(aSection({ agentId: "agent-1" }));
  repository.save(aSection({ agentId: "agent-1" }));
  repository.save(aSection({ agentId: "agent-1", sessionId: "session-2" }));

  expect(rowsOf(database, "agent")).toEqual([
    expect.objectContaining({ session_id: 1, claude_agent_id: "agent-1" }),
    expect.objectContaining({ session_id: 2, claude_agent_id: "agent-1" }),
  ]);
});

test.each<[string, [string, number][], string]>([
  ["the last row of the file", [typed("baker", 1), typed("cook", 2)], "cook"],
  ["the last row of the file, saved first", [typed("cook", 2), typed("baker", 1)], "cook"],
  ["the last row, when one between comes last", [typed("baker", 1), typed("cook", 3), typed("maid", 2)], "cook"],
  ["the same row, read better", [typed("baker", 1), typed("cook", 1)], "cook"],
])("the type of an agent is told by %s", (_case: string, types: [string, number][], expected: string): void => {
  const { database, repository }: Store = emptyStore();

  for (const [agentType, position] of types) {
    repository.save(
      aSection({
        agentTypes: [{ owner: AGENT, agentType, position }],
        mainAgentTypes: [{ sessionId: "session-1", agentType, position }],
      }),
    );
  }

  expect(rowsOf(database, "agent").map((agent: Row): unknown => agent.agent_type)).toEqual([expected, expected]);
});

test.each<[string, (store: Store) => void, string]>([
  ["the transcript, read first", saveTypeThenFile, "cook"],
  ["the transcript, read last", saveFileThenType, "cook"],
  ["the small file alone, as it was last read", saveFileTwice, "sous-chef"],
])("the type of an agent comes from %s", (_case: string, saveBoth: (store: Store) => void, expected: string): void => {
  const store: Store = emptyStore();

  saveBoth(store);

  expect(agentOneOf(store.database)).toMatchObject({ agent_type: expected });
});

test("the small file of an agent that is not known yet adds it", (): void => {
  const { database, repository }: Store = emptyStore();

  repository.saveAgentFiles([anAgentFile(), anAgentFile({ agentId: "agent-2", toolUseId: "tool-2", depth: 2 })]);

  expect(rowsOf(database, "agent")).toEqual([
    expect.objectContaining({
      claude_agent_id: "agent-1",
      agent_type: "baker",
      agent_type_position: -1,
      started_by_tool_use_id: "tool-1",
      depth: 1,
      last_active_at: null,
    }),
    expect.objectContaining({ claude_agent_id: "agent-2", started_by_tool_use_id: "tool-2", depth: 2 }),
  ]);
});

test("a small file that lacks something takes nothing away, and one that says something else replaces it", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.saveAgentFiles([anAgentFile()]);
  const before: Row | undefined = agentOneOf(database);

  repository.saveAgentFiles([anAgentFile({ agentType: null, toolUseId: null, depth: null })]);
  const afterALack: Row | undefined = agentOneOf(database);
  repository.saveAgentFiles([anAgentFile({ toolUseId: "tool-9", depth: 3 })]);

  expect(afterALack).toEqual(before);
  expect(agentOneOf(database)).toEqual({ ...before, started_by_tool_use_id: "tool-9", depth: 3 });
});

test("small files are saved all together or not at all", (): void => {
  const { database, repository }: Store = emptyStore();
  const contentsBefore: Record<string, Row[]> = contentsOf(database);
  const broken: AgentFile = anAgentFile({ agentId: "agent-2", depth: 1.5 });

  expect((): void => repository.saveAgentFiles([anAgentFile(), broken])).toThrow("cannot store REAL value");

  expect(contentsOf(database)).toEqual(contentsBefore);
});

test.each<[string, (store: Store) => void, Row]>([
  ["the main conversation, by the small file", (store: Store): void => saveParent(store, MAIN, "file"), MAIN_IS_PARENT],
  ["the main conversation, by the result", (store: Store): void => saveParent(store, MAIN, "result"), MAIN_IS_PARENT],
  [
    "another agent",
    (store: Store): void => saveParent(store, agentOf("session-1", "agent-0"), "file"),
    { is_known: 1, parent: "agent-0" },
  ],
  [
    "not known, when the tool call is not",
    (store: Store): void => store.repository.saveAgentFiles([anAgentFile()]),
    NOT_KNOWN,
  ],
  [
    "not known, when nothing names the tool call",
    (store: Store): void => store.repository.save(aSection({ agentId: "agent-1" })),
    NOT_KNOWN,
  ],
  [
    "not known, when the tool is another one",
    (store: Store): void => saveParent(store, MAIN, "result", "Bash"),
    NOT_KNOWN,
  ],
  ["not known, when its owner is in doubt", (store: Store): void => saveParent(store, UNKNOWN, "file"), NOT_KNOWN],
])("the parent of an agent is %s", (_case: string, saveFacts: (store: Store) => void, expected: Row): void => {
  const store: Store = emptyStore();
  saveFacts(store);

  const parent: unknown = store.database.prepare(FIND_PARENT).get();

  expect(parent).toEqual(expected);
});

/** A start that differs from {@link aStart} in every value. */
function anotherStart(time: number): AgentStart {
  return {
    owner: MAIN,
    time: new Date(time),
    folder: "/made-up/kitchen",
    branch: null,
    version: "2.1.359",
    entrypoint: "sdk",
    sessionKind: null,
  };
}

function typed(agentType: string, position: number): [string, number] {
  return [agentType, position];
}

function saveTypeThenFile({ repository }: Store): void {
  repository.save(aSection({ agentTypes: [{ owner: AGENT, agentType: "cook", position: 0 }] }));
  repository.saveAgentFiles([anAgentFile()]);
}

function saveFileThenType({ repository }: Store): void {
  repository.saveAgentFiles([anAgentFile()]);
  repository.save(aSection({ agentTypes: [{ owner: AGENT, agentType: "cook", position: 0 }] }));
}

function saveFileTwice({ repository }: Store): void {
  repository.saveAgentFiles([anAgentFile()]);
  repository.saveAgentFiles([anAgentFile({ agentType: "sous-chef" })]);
}

/** Saves the tool call that started agent-1, and the link to it from only one of the two places that name it. */
function saveParent({ repository }: Store, owner: FactOwner, link: "file" | "result", tool: string = "Agent"): void {
  repository.save(aSection({ agentId: "agent-1" }));
  repository.save(aSection({ calls: [aCall({ owner, turn: null })], toolCalls: [aToolCall({ name: tool })] }));
  if (link === "file") {
    repository.saveAgentFiles([anAgentFile()]);
  } else {
    repository.save(aSection({ toolResults: [aToolResult({ owner })] }));
  }
}

function agentOneOf(database: DatabaseSync): Row | undefined {
  return rowsOf(database, "agent").find((agent: Row): boolean => agent.claude_agent_id === "agent-1");
}
