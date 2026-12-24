import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { ConversationFact } from "./conversation/conversation-fact";
import { FactOwner } from "./fact-owner";
import { contentsOf, emptyStore, refusalOf, Row, Store } from "./history.test-helper";
import { TranscriptSection } from "./transcript-section";
import {
  aCall,
  aCompaction,
  aCostTotal,
  aFullSection,
  AGENT,
  agentOf,
  aMessage,
  anAgentFile,
  anApiError,
  anOrigin,
  aProgress,
  aRecap,
  aRequest,
  aSection,
  aStart,
  aTitle,
  aToolCall,
  aToolResult,
  aTurn,
  aTurnEnd,
  FIRST_TURN,
  mainOf,
} from "./transcript-section.test-helper";

const IN_FIRST_TURN: Row = { agent_id: 1, turn_index: 1 };

test("everything that a section says is saved", (): void => {
  const { database, repository }: Store = emptyStore();

  repository.save(aFullSection());

  expect(contentsOf(database)).toEqual({
    session: [{ id: 1, claude_session_id: "session-1", initial_prompt: "Bake a cake" }],
    agent: [
      {
        id: 1,
        session_id: 1,
        claude_agent_id: null,
        started_at: 1000,
        start_folder: "/made-up/bakery",
        start_branch: "main",
        claude_version: "2.1.358",
        entrypoint: "cli",
        session_kind: "bg",
        last_active_at: 5000,
        agent_type: "head-baker",
        agent_type_position: 4,
        description: null,
        started_by_tool_use_id: null,
        depth: null,
      },
      expect.objectContaining({ id: 2, claude_agent_id: "agent-1", agent_type: "baker", agent_type_position: 3 }),
    ],
    turn: [
      {
        ...IN_FIRST_TURN,
        prompt_index: 1,
        prompt_row_uuid: "prompt-1",
        started_at: 2000,
        origin: "human",
        prompt_source: "typed",
        row_source: "user",
      },
    ],
    message: [
      {
        ...IN_FIRST_TURN,
        row_uuid: "prompt-1",
        kind: "prompt",
        sent_at: 2000,
        origin: "human",
        prompt_source: "typed",
        row_source: "user",
        own_turn_index: 1,
        own_prompt_index: 6,
        follows_row_uuid: "row-0",
      },
    ],
    turn_end: [{ ...IN_FIRST_TURN, row_uuid: "end-1", ended_at: 4500, duration_in_milliseconds: 2500 }],
    compaction: [
      {
        ...IN_FIRST_TURN,
        row_uuid: "compaction-1",
        occurred_at: 4400,
        set_off_by: "auto",
        tokens_before: 900,
        tokens_after: 100,
        dropped_tokens_so_far: 1500,
        duration_in_milliseconds: 70,
        was_prepared: 1,
      },
    ],
    recap: [{ ...IN_FIRST_TURN, row_uuid: "recap-1", written_at: 9000, text: "The cake is in the oven." }],
    api_call: [
      {
        ...IN_FIRST_TURN,
        id: 1,
        message_id: "message-1",
        request_id: "request-1",
        answered_at: 4000,
        model: "claude-example-1",
        skill: "bakery:knead",
        stop_reason: "end_turn",
        effort: "high",
        uncached_input_tokens: 11,
        output_tokens: 12,
        five_minute_cache_write_tokens: 13,
        one_hour_cache_write_tokens: 14,
        cache_read_tokens: 15,
        thinking_tokens: 5,
        speed: "standard",
        processing_place: "global",
        service_tier: "priority",
        web_searches: 2,
        unknown_usage_parts: '["message.usage.new_field"]',
      },
    ],
    tool_call: [
      {
        tool_use_id: "tool-1",
        agent_id: 1,
        api_call_id: 1,
        name: "Agent",
        skill: null,
        input_size: 40,
        answered_at: 4300,
        is_error: 0,
        result_size: 200,
        other_result_parts: '[{"kind":"image","count":1}]',
        started_claude_agent_id: "agent-1",
      },
    ],
    api_request: [
      {
        ...IN_FIRST_TURN,
        request_id: "request-1",
        sent_at: 3000,
        model: "claude-example-1",
        source: "repl_main_thread",
      },
    ],
    api_error: [
      { ...IN_FIRST_TURN, row_uuid: "error-1", request_id: "request-2", occurred_at: 5000, error_code: "overloaded" },
    ],
    session_worktree: [
      {
        id: 1,
        session_id: 1,
        path: "/made-up/bakery/.claude/worktrees/oven",
        name: "oven",
        branch: "worktree-oven",
        folder_before_entering: "/made-up/bakery",
      },
    ],
    session_title: [{ session_id: 1, source: "custom", title: "Cakes", position: 7 }],
    session_origin: [
      {
        session_id: 1,
        origin_claude_session_id: "session-0",
        type: "claude_code_session",
        via: "compact",
        position: 8,
      },
    ],
    cost_total: [{ session_id: 1, counted_since: 900, cost_in_dollars: 1.25, is_cost_incomplete: 0 }],
    model_cost: [
      {
        session_id: 1,
        counted_since: 900,
        model: "claude-example-1",
        uncached_input_tokens: 21,
        output_tokens: 22,
        five_minute_cache_write_tokens: 23,
        one_hour_cache_write_tokens: 24,
        cache_read_tokens: 25,
        thinking_tokens: 6,
        web_searches: 3,
        cost_in_dollars: 1.125,
      },
    ],
    transcript_file: [
      {
        file_id: "41",
        path: "/made-up/session-1.jsonl",
        read_bytes: 900,
        preceding_hash: "hash-1",
        is_inside_skipped_line: 0,
        reader_version: 1,
        running_turn_index: null,
        agent_id: 1,
        running_turn_agent_id: null,
        read_rows: 12,
      },
    ],
    reading_problem: [{ file_id: "41", kind: "unknownRow", name: "new-row", row_count: 2 }],
  });
});

test("saving a section or a small file again changes nothing", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aFullSection());
  repository.saveAgentFiles([anAgentFile()]);
  const contentsBefore: Record<string, Row[]> = contentsOf(database);

  repository.save(aFullSection());
  repository.saveAgentFiles([anAgentFile()]);

  expect(contentsOf(database)).toEqual(contentsBefore);
});

test("a copy and its original leave the same history in whichever order they are read", (): void => {
  const original: TranscriptSection = aSection({ ...conversationOf("session-1"), progress: progressOfFile("41") });
  const copy: TranscriptSection = aSection({
    ...conversationOf("session-1"),
    sessionId: "session-2",
    calls: [aCall(), aCall({ messageId: "message-2", owner: mainOf("session-2"), turn: FIRST_TURN })],
    progress: progressOfFile("42"),
  });

  const originalFirst: Record<string, Row[]> = historyWithoutKeys([original, copy]);
  const copyFirst: Record<string, Row[]> = historyWithoutKeys([copy, original]);

  expect(originalFirst.api_call).toEqual([
    expect.objectContaining({ message_id: "message-1", agent_id: "session-1/null", turn_index: 1 }),
    expect.objectContaining({ message_id: "message-2", agent_id: "session-2/null", turn_index: null }),
  ]);
  expect(copyFirst).toEqual(originalFirst);
});

test("a copy whose rows name its own session takes nothing from the original, and starts turns of its own", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection(conversationOf("session-1")));
  const contentsBefore: Record<string, Row[]> = contentsOf(database);

  repository.save(aSection({ sessionId: "session-2", ...conversationOf("session-2"), progress: progressOfFile("42") }));

  const contents: Record<string, Row[]> = contentsOf(database);
  for (const table of [
    "message",
    "turn_end",
    "compaction",
    "recap",
    "api_call",
    "tool_call",
    "api_request",
    "api_error",
  ]) {
    expect(contents[table]).toEqual(contentsBefore[table]);
  }
  expect(contents.turn).toEqual([
    expect.objectContaining({ agent_id: 1, turn_index: 1, prompt_row_uuid: "prompt-1" }),
    expect.objectContaining({ agent_id: 2, turn_index: 1, prompt_row_uuid: "prompt-1" }),
  ]);
  expect(contents.session?.map((session: Row): unknown => session.initial_prompt)).toEqual([
    "Bake a cake",
    "Bake a cake",
  ]);
  // Only its turn counts for the copy, and not the call or the error that came later.
  expect(contents.agent).toEqual([
    ...(contentsBefore.agent ?? []),
    expect.objectContaining({ session_id: 2, started_at: 1000, last_active_at: 2000 }),
  ]);
});

test("a section saves what belongs to several conversations, each with its own", (): void => {
  const { database, repository }: Store = emptyStore();
  const other: Pick<ConversationFact, "owner" | "turn"> = { owner: agentOf("session-0", "agent-1"), turn: null };

  repository.save(
    aSection({
      starts: [aStart(), aStart({ owner: AGENT, folder: "/made-up/kitchen" })],
      calls: [aCall({ turn: null }), aCall({ messageId: "message-2", ...other })],
    }),
  );

  const contents: Record<string, Row[]> = contentsOf(database);
  expect(contents.agent).toEqual([
    expect.objectContaining({ id: 1, session_id: 1, claude_agent_id: null, start_folder: "/made-up/bakery" }),
    expect.objectContaining({ id: 2, session_id: 1, claude_agent_id: "agent-1", start_folder: "/made-up/kitchen" }),
    expect.objectContaining({ id: 3, session_id: 2, claude_agent_id: "agent-1", start_folder: null }),
  ]);
  expect(contents.api_call).toEqual([
    expect.objectContaining({ message_id: "message-1", agent_id: 1 }),
    expect.objectContaining({ message_id: "message-2", agent_id: 3 }),
  ]);
});

test.each<[string, Partial<TranscriptSection>, string]>([
  [
    "a call in a turn that was never saved",
    { calls: [aCall({ turn: { owner: FIRST_TURN.owner, turnIndex: 9 } })] },
    "FOREIGN KEY constraint failed",
  ],
  ["a time that is none", { calls: [aCall({ time: new Date(Number.NaN) })] }, "NOT NULL constraint failed"],
])(
  "a section with %s is not saved in part",
  (_case: string, changes: Partial<TranscriptSection>, message: string): void => {
    const { database, repository }: Store = emptyStore();
    const contentsBefore: Record<string, Row[]> = contentsOf(database);

    const refusal: string = refusalOf((): void => repository.save(aSection({ turns: [aTurn()], ...changes })));

    expect(refusal).toContain(message);
    expect(contentsOf(database)).toEqual(contentsBefore);
  },
);

test("the calls of an agent are read in the order of time from the index, without a scan or a sort", (): void => {
  const { database }: { database: DatabaseSync } = emptyStore();

  const plan: Row[] = database
    .prepare("EXPLAIN QUERY PLAN SELECT output_tokens FROM api_call WHERE agent_id = ? ORDER BY answered_at")
    .all(1);

  expect(plan.map((step: Row): unknown => step.detail)).toEqual([
    "SEARCH api_call USING INDEX api_call_by_agent_and_time (agent_id=?)",
  ]);
});

/** One of everything that a copy repeats, with the session that its rows name. */
function conversationOf(sessionId: string): Partial<TranscriptSection> {
  const owner: FactOwner = mainOf(sessionId);
  const at: Pick<ConversationFact, "owner" | "turn"> = { owner, turn: { owner, turnIndex: 1 } };

  return {
    starts: [aStart({ owner })],
    turns: [aTurn({ owner })],
    messages: [aMessage(at)],
    turnEnds: [aTurnEnd(at)],
    compactions: [aCompaction(at)],
    recaps: [aRecap(at)],
    calls: [aCall(at)],
    toolCalls: [aToolCall()],
    toolResults: [aToolResult({ owner })],
    requests: [aRequest(at)],
    apiErrors: [anApiError(at)],
    titles: [aTitle({ sessionId })],
    origins: [anOrigin({ sessionId })],
    costTotals: [aCostTotal({ sessionId })],
  };
}

function progressOfFile(fileId: string): TranscriptSection["progress"] {
  return aProgress({ fileId, path: `/made-up/${fileId}.jsonl` });
}

/** Saves the sections and reads the history with the names of sessions and agents in place of their keys. */
function historyWithoutKeys(sections: TranscriptSection[]): Record<string, Row[]> {
  const { database, repository }: Store = emptyStore();
  for (const section of sections) {
    repository.save(section);
  }
  const { session: sessions = [], agent: agents = [], ...tables }: Record<string, Row[]> = contentsOf(database);
  const sessionName = (key: unknown): string =>
    String(sessions.find((session: Row): boolean => session.id === key)?.claude_session_id);
  const agentName = (key: unknown): string => {
    const agent: Row | undefined = agents.find((candidate: Row): boolean => candidate.id === key);

    return `${sessionName(agent?.session_id)}/${String(agent?.claude_agent_id)}`;
  };
  const named = ({ id, session_id: sessionKey, agent_id: agentKey, api_call_id: callKey, ...row }: Row): Row => ({
    ...row,
    has_id: id === undefined ? 0 : 1,
    has_call: callKey === undefined || callKey === null ? 0 : 1,
    session_id: sessionKey === undefined ? null : sessionName(sessionKey),
    agent_id: agentKey === undefined ? null : agentName(agentKey),
  });
  const sorted = (rows: Row[]): Row[] =>
    rows.map(named).sort((one: Row, other: Row): number => JSON.stringify(one).localeCompare(JSON.stringify(other)));

  return Object.fromEntries(
    Object.entries({ ...tables, session: sessions, agent: agents }).map(
      ([table, rows]: [string, Row[]]): [string, Row[]] => [table, sorted(rows)],
    ),
  );
}
