import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { ApiCall } from "../calls/api-call";
import { ToolCall, ToolResult } from "../calls/tool-call";
import { FactOwner } from "../fact-owner";
import { contentsOf, emptyStore, parentOf, refusalOf, Row, rowsOf, Store } from "../history.test-helper";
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
  mainOf,
  UNKNOWN,
} from "../transcript-section.test-helper";
import { AgentFile, AgentStart } from "./agent-start";

const AGENT_0: FactOwner = agentOf("session-1", "agent-0");

/** A tool call with the call that asked for it and its result. */
interface ToolCallOfTest {
  call: ApiCall;
  toolCall: ToolCall;
  toolResult: ToolResult;
}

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

test("a copied row tells how an agent started only while nothing else does", (): void => {
  const { database, repository }: Store = emptyStore();
  const startOfCopy: AgentStart = { ...anotherStart(2000), isFromCopy: true };
  const earlierOfCopy: AgentStart = { ...anotherStart(500), isFromCopy: true };

  const folders: unknown[] = [startOfCopy, earlierOfCopy, aStart(), earlierOfCopy].map((start: AgentStart): unknown => {
    repository.save(aSection({ starts: [start] }));

    return rowsOf(database, "agent").map(({ started_at: time, start_folder: folder }: Row): unknown => [time, folder]);
  });

  expect(folders).toEqual([
    [[2000, "/made-up/kitchen"]],
    [[2000, "/made-up/kitchen"]],
    [[1000, "/made-up/bakery"]],
    [[1000, "/made-up/bakery"]],
  ]);
});

test("an agent of which only the small file was read is not drawn below the agent that started it", (): void => {
  const store: Store = emptyStore();
  startedBy(MAIN, "file")(store);

  const parentBefore: Row | undefined = parentOf(store.database, "session-1", "agent-1");
  store.repository.save(aSection({ agentId: "agent-1", starts: [aStart({ owner: AGENT })] }));

  expect(parentBefore).toBeUndefined();
  expect(parentOf(store.database, "session-1", "agent-1")).toEqual({ parent: null });
});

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
      description: "Count the sacks",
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

  repository.saveAgentFiles([anAgentFile({ agentType: null, description: undefined, toolUseId: null, depth: null })]);
  const afterALack: Row | undefined = agentOneOf(database);
  repository.saveAgentFiles([anAgentFile({ toolUseId: "tool-9", depth: 3 })]);

  expect(afterALack).toEqual(before);
  expect(agentOneOf(database)).toEqual({ ...before, started_by_tool_use_id: "tool-9", depth: 3 });
});

test.each<[string, AgentFile[], string | null]>([
  ["what the file says", [anAgentFile()], "Count the sacks"],
  [
    "what the file says now, when it says something else",
    [anAgentFile(), anAgentFile({ description: "Weigh the sacks" })],
    "Weigh the sacks",
  ],
  [
    "what it said before, when it lacks one now",
    [anAgentFile(), anAgentFile({ description: undefined })],
    "Count the sacks",
  ],
  ["nothing, when the reader holds it back now", [anAgentFile(), anAgentFile({ description: null })], null],
  ["nothing, when the file never had one", [anAgentFile({ description: undefined })], null],
])("the description of an agent is %s", (_case: string, files: AgentFile[], expected: string | null): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ agentId: "agent-1", agentTypes: [{ owner: AGENT, agentType: "cook", position: 0 }] }));

  for (const file of files) {
    repository.saveAgentFiles([file, anAgentFile({ agentId: "agent-2", description: "Sweep the floor" })]);
  }

  expect(rowsOf(database, "agent").map((agent: Row): unknown => agent.description)).toEqual([
    expected,
    "Sweep the floor",
  ]);
});

test("small files are saved all together or not at all", (): void => {
  const { database, repository }: Store = emptyStore();
  const contentsBefore: Record<string, Row[]> = contentsOf(database);
  const broken: AgentFile = anAgentFile({ agentId: "agent-2", depth: 1.5 });

  const refusal: string = refusalOf((): void => repository.saveAgentFiles([anAgentFile(), broken]));

  expect(refusal).toContain("cannot store REAL value");
  expect(contentsOf(database)).toEqual(contentsBefore);
});

test.each<[string, (store: Store) => void, Row | undefined]>([
  ["the main conversation, by the small file", startedBy(MAIN, "file"), { parent: null }],
  ["the main conversation, by the result", startedBy(MAIN, "result"), { parent: null }],
  ["another agent", startedBy(agentOf("session-1", "agent-0"), "file"), { parent: "agent-0" }],
  [
    "not known, when the tool call is not",
    (store: Store): void => store.repository.saveAgentFiles([anAgentFile()]),
    undefined,
  ],
  [
    "not known, when nothing names the tool call",
    (store: Store): void => store.repository.save(aSection({ agentId: "agent-1", starts: [aStart({ owner: AGENT })] })),
    undefined,
  ],
  ["not known, when the tool is another one", startedBy(MAIN, "result", { name: "Bash" }), undefined],
  ["not known, when its owner is in doubt", startedBy(UNKNOWN, "file"), { parent: "<unknown>" }],
  ["not known, when another session has the result", startedBy(mainOf("session-2"), "result"), undefined],
  ["not known, when another session has the tool call", startedBy(mainOf("session-2"), "file"), undefined],
])(
  "the parent of an agent is %s",
  (_case: string, saveFacts: (store: Store) => void, expected: Row | undefined): void => {
    const store: Store = emptyStore();
    store.repository.save(aSection({ agentId: "agent-1", starts: [aStart({ owner: AGENT })] }));
    saveFacts(store);

    const parent: Row | undefined = parentOf(store.database, "session-1", "agent-1");

    expect(parent).toEqual(expected);
  },
);

test.each<[string, ToolCallOfTest[]]>([
  ["the earliest of two", [startingCall(1, 1000, AGENT_0), startingCall(2, 2000, MAIN)]],
  ["the earliest of two, saved last", [startingCall(1, 2000, MAIN), startingCall(2, 1000, AGENT_0)]],
  ["one of the tool Agent", [startingCall(1, 100, MAIN, "TaskOutput"), startingCall(2, 1000, AGENT_0)]],
  ["one of its own session", [startingCall(1, 100, mainOf("session-2")), startingCall(2, 1000, AGENT_0)]],
])(
  "when several results name an agent, its parent is told by %s",
  (_case: string, toolCalls: ToolCallOfTest[]): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ agentId: "agent-1", starts: [aStart({ owner: AGENT })] }));
    for (const { call, toolCall, toolResult } of toolCalls) {
      repository.save(aSection({ calls: [call], toolCalls: [toolCall], toolResults: [toolResult] }));
    }

    const parent: Row | undefined = parentOf(database, "session-1", "agent-1");

    expect(parent).toEqual({ parent: "agent-0" });
  },
);

test("the tool call that the small file names tells the parent, whatever other results name the agent", (): void => {
  const { database, repository }: Store = emptyStore();
  const { call, toolCall, toolResult }: ToolCallOfTest = startingCall(2, 100, MAIN);
  repository.save(aSection({ agentId: "agent-1", starts: [aStart({ owner: AGENT })] }));
  startedBy(AGENT_0, "file")({ database, repository });
  repository.save(aSection({ toolResults: [aToolResult({ owner: AGENT_0, time: new Date(4300) })] }));

  repository.save(aSection({ calls: [call], toolCalls: [toolCall], toolResults: [toolResult] }));

  expect(parentOf(database, "session-1", "agent-1")).toEqual({ parent: "agent-0" });
});

test("agents of two sessions that have the same ID have parents of their own", (): void => {
  const store: Store = emptyStore();
  store.repository.save(
    aSection({ starts: [aStart({ owner: AGENT }), aStart({ owner: agentOf("session-2", "agent-1") })] }),
  );

  startedBy(MAIN, "result")(store);

  expect(parentOf(store.database, "session-1", "agent-1")).toEqual({ parent: null });
  expect(parentOf(store.database, "session-2", "agent-1")).toBeUndefined();
});

/** A start that differs from {@link aStart} in every value. */
function anotherStart(time: number): AgentStart {
  return {
    owner: MAIN,
    isFromCopy: false,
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
function startedBy(owner: FactOwner, link: "file" | "result", changes: Partial<ToolCall> = {}): (store: Store) => void {
  return ({ repository }: Store): void => {
    repository.save(aSection({ calls: [aCall({ owner, turn: null })], toolCalls: [aToolCall(changes)] }));
    if (link === "file") {
      repository.saveAgentFiles([anAgentFile()]);
    } else {
      repository.save(aSection({ toolResults: [aToolResult({ owner })] }));
    }
  };
}

/** A tool call whose result names agent-1. */
function startingCall(number: number, time: number, owner: FactOwner, name: string = "Agent"): ToolCallOfTest {
  const messageId: string = `message-${number}`;
  const toolUseId: string = `tool-${number}`;

  return {
    call: aCall({ owner, messageId, turn: null }),
    toolCall: aToolCall({ messageId, toolUseId, name }),
    toolResult: aToolResult({ owner, toolUseId, time: new Date(time) }),
  };
}

function agentOneOf(database: DatabaseSync): Row | undefined {
  return rowsOf(database, "agent").find((agent: Row): boolean => agent.claude_agent_id === "agent-1");
}
