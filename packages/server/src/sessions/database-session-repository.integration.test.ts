import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { openDatabase } from "../database";
import { ApiCall } from "./api-call";
import { DatabaseSessionRepository } from "./database-session-repository";
import { ReadingProgress } from "./reading-progress";
import { AgentStart, ApiError, ApiRequest, SessionWorktree, TranscriptSection, Turn } from "./transcript-section";

const TABLES = [
  "session",
  "agent",
  "turn",
  "api_call",
  "api_request",
  "api_error",
  "session_worktree",
  "transcript_file",
] as const;

type Row = Record<string, SQLOutputValue>;

type Table = (typeof TABLES)[number];

interface Store {
  database: DatabaseSync;
  repository: DatabaseSessionRepository;
}

test("everything that a section says is saved", (): void => {
  const { database, repository }: Store = emptyStore();

  repository.save(
    aSection({
      start: aStart(),
      turns: [aTurn()],
      calls: [aCall()],
      requests: [aRequest()],
      apiErrors: [anApiError()],
      worktrees: [aWorktree()],
    }),
  );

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
      },
    ],
    turn: [
      {
        agent_id: 1,
        turn_index: 1,
        prompt_index: 1,
        prompt_row_uuid: "prompt-1",
        started_at: 2000,
        origin: "human",
        prompt_source: "typed",
        row_source: "user",
      },
    ],
    api_call: [
      {
        id: 1,
        message_id: "message-1",
        agent_id: 1,
        turn_index: 1,
        request_id: "request-1",
        answered_at: 4000,
        model: "claude-example-1",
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
    api_request: [
      {
        request_id: "request-1",
        agent_id: 1,
        turn_index: 1,
        sent_at: 3000,
        model: "claude-example-1",
        source: "repl_main_thread",
      },
    ],
    api_error: [
      {
        row_uuid: "error-1",
        agent_id: 1,
        turn_index: 1,
        request_id: "request-2",
        occurred_at: 5000,
        error_code: "overloaded",
      },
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
    transcript_file: [
      {
        file_id: "41",
        path: "/made-up/session-1.jsonl",
        read_bytes: 900,
        preceding_hash: "hash-1",
        is_inside_skipped_line: 0,
        reader_version: 1,
        running_turn_index: 1,
      },
    ],
  });
});

test("saving a section again changes nothing", (): void => {
  const { database, repository }: Store = emptyStore();
  const section: TranscriptSection = aSection({
    start: aStart(),
    turns: [aTurn()],
    calls: [aCall({ time: new Date(4000) }), aCall({ time: new Date(4500) })],
    requests: [aRequest()],
    apiErrors: [anApiError()],
    worktrees: [aWorktree()],
  });
  repository.save(section);
  const contentsBefore: Record<string, Row[]> = contentsOf(database);

  repository.save(section);

  expect(contentsOf(database)).toEqual(contentsBefore);
});

test.each([
  ["a later time", { time: new Date(4500) }, {}],
  ["an earlier time", { time: new Date(3500) }, { answered_at: 3500 }],
  ["another model", { model: "claude-example-2" }, { model: "claude-example-2" }],
  [
    "other token counts",
    { tokens: { uncachedInput: 0, output: 21, fiveMinuteCacheWrite: 1, oneHourCacheWrite: 2, cacheRead: 3 } },
    {
      uncached_input_tokens: 0,
      output_tokens: 21,
      five_minute_cache_write_tokens: 1,
      one_hour_cache_write_tokens: 2,
      cache_read_tokens: 3,
    },
  ],
  ["no unknown parts any more", { unknownUsageParts: [] }, { unknown_usage_parts: "[]" }],
  [
    "other optional values",
    {
      turnIndex: 2,
      requestId: "request-9",
      stopReason: "tool_use",
      effort: "low",
      thinkingTokens: 0,
      speed: "fast",
      processingPlace: "us",
      serviceTier: "batch",
      webSearches: 0,
    },
    {
      turn_index: 2,
      request_id: "request-9",
      stop_reason: "tool_use",
      effort: "low",
      thinking_tokens: 0,
      speed: "fast",
      processing_place: "us",
      service_tier: "batch",
      web_searches: 0,
    },
  ],
  [
    "no optional values",
    {
      turnIndex: null,
      requestId: null,
      stopReason: null,
      effort: null,
      thinkingTokens: null,
      speed: null,
      processingPlace: null,
      serviceTier: null,
      webSearches: null,
    },
    {},
  ],
])(
  "a call that comes again with %s is still one call",
  (_case: string, changes: Partial<ApiCall>, expectedChanges: Row): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(
      aSection({ turns: [aTurn(), aTurn({ turnIndex: 2, promptRowUuid: "prompt-2" })], calls: [aCall()] }),
    );
    const [callBefore]: Row[] = rowsOf(database, "api_call");

    repository.save(aSection({ calls: [aCall(changes)] }));

    expect(rowsOf(database, "api_call")).toEqual([{ ...callBefore, ...expectedChanges }]);
  },
);

test("a call is saved without the properties that the history does not know", (): void => {
  const { database, repository }: Store = emptyStore();
  const callWithMore: ApiCall & { blockIndex: number } = { ...aCall({ turnIndex: null }), blockIndex: 0 };

  repository.save(aSection({ calls: [callWithMore] }));

  expect(rowsOf(database, "api_call")).toHaveLength(1);
});

test("the turns of a better reading replace those of an earlier one that had missed a prompt", (): void => {
  const { database, repository }: Store = emptyStore();
  const first: Turn = aTurn({ promptRowUuid: "prompt-a", time: new Date(100) });
  const missed: Turn = aTurn({ turnIndex: 2, promptRowUuid: "prompt-b", time: new Date(200) });
  const last: Turn = aTurn({ promptRowUuid: "prompt-c", time: new Date(300) });
  repository.save(
    aSection({
      agentId: "agent-1",
      turns: [first, { ...last, turnIndex: 2 }],
      calls: [aCall({ time: new Date(250) })],
    }),
  );

  repository.save(
    aSection({
      agentId: "agent-1",
      turns: [first, missed, { ...last, turnIndex: 3 }],
      calls: [aCall({ turnIndex: 2, time: new Date(250) })],
    }),
  );

  expect(rowsOf(database, "turn")).toEqual([
    expect.objectContaining({ turn_index: 1, prompt_row_uuid: "prompt-a", started_at: 100 }),
    expect.objectContaining({ turn_index: 2, prompt_row_uuid: "prompt-b", started_at: 200 }),
    expect.objectContaining({ turn_index: 3, prompt_row_uuid: "prompt-c", started_at: 300 }),
  ]);
  expect(rowsOf(database, "api_call")).toEqual([expect.objectContaining({ turn_index: 2 })]);
});

test("a later prompt changes nothing about a turn, and the one that started it can change what is known of it", (): void => {
  const { database, repository }: Store = emptyStore();
  const secondPrompt: Turn = aTurn({ promptRowUuid: "prompt-2", time: new Date(9000), origin: "peer" });
  repository.save(aSection({ turns: [aTurn(), secondPrompt] }));
  const [turnBefore]: Row[] = rowsOf(database, "turn");

  repository.save(
    aSection({
      turns: [
        aTurn({ promptIndex: 7, time: new Date(2001), origin: "peer", promptSource: "queued", rowSource: "harness" }),
        secondPrompt,
      ],
    }),
  );

  expect(turnBefore).toMatchObject({ prompt_row_uuid: "prompt-1", started_at: 2000, origin: "human" });
  expect(rowsOf(database, "turn")).toEqual([
    {
      ...turnBefore,
      prompt_index: 7,
      started_at: 2001,
      origin: "peer",
      prompt_source: "queued",
      row_source: "harness",
    },
  ]);
});

test.each([
  ["the prompt that starts turn 1 of the main conversation", null, [aTurn()], "Bake a cake"],
  [
    "the first saved of two prompts with the same position and time",
    null,
    [aTurn(), aTurn({ promptRowUuid: "prompt-2", initialText: "Another text" })],
    "Bake a cake",
  ],
  [
    "an earlier prompt with the same position that is read later",
    null,
    [aTurn(), aTurn({ promptRowUuid: "prompt-0", time: new Date(1999), initialText: "Bake a loaf" })],
    "Bake a loaf",
  ],
  ["the same prompt, read better", null, [aTurn(), aTurn({ initialText: "Bake two cakes" })], "Bake two cakes"],
  ["no prompt that has lost its text since", null, [aTurn(), aTurn({ initialText: null })], null],
  ["no prompt of a later turn", null, [aTurn({ turnIndex: 2 })], null],
  ["no prompt of another agent", "agent-1", [aTurn()], null],
])(
  "the text that a session keeps is that of %s",
  (_case: string, agentId: string | null, turns: Turn[], expected: string | null): void => {
    const { database, repository }: Store = emptyStore();

    repository.save(aSection({ agentId, turns }));

    expect(rowsOf(database, "session")).toEqual([{ id: 1, claude_session_id: "session-1", initial_prompt: expected }]);
  },
);

test("a request and an error that are read again are changed in their place", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ turns: [aTurn()], requests: [aRequest()], apiErrors: [anApiError()] }));

  repository.save(
    aSection({
      requests: [aRequest({ turnIndex: null, time: new Date(3001), model: "claude-example-2", source: "compact" })],
      apiErrors: [anApiError({ turnIndex: null, requestId: "request-9", time: new Date(5001), errorCode: null })],
    }),
  );

  expect(rowsOf(database, "api_request")).toEqual([
    {
      request_id: "request-1",
      agent_id: 1,
      turn_index: null,
      sent_at: 3001,
      model: "claude-example-2",
      source: "compact",
    },
  ]);
  expect(rowsOf(database, "api_error")).toEqual([
    {
      row_uuid: "error-1",
      agent_id: 1,
      turn_index: null,
      request_id: "request-9",
      occurred_at: 5001,
      error_code: null,
    },
  ]);
});

test.each([
  ["an earlier start", anotherStart(999), anotherStart(999)],
  ["the same start, read again", anotherStart(1000), anotherStart(1000)],
  ["a later start", anotherStart(1001), aStart()],
  ["no start", null, aStart()],
])(
  "an agent keeps its earliest start when it comes with %s",
  (_case: string, start: AgentStart | null, expected: AgentStart): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ start: aStart() }));

    repository.save(aSection({ start }));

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
  repository.save(aSection({ agentId: "agent-1", start: aStart({ folder: "/made-up/kitchen" }), turns: [aTurn()] }));

  repository.save(aSection({ start: aStart(), turns: [aTurn()] }));

  expect(rowsOf(database, "session")).toHaveLength(1);
  expect(rowsOf(database, "agent")).toEqual([
    expect.objectContaining({ id: 1, claude_agent_id: "agent-1", start_folder: "/made-up/kitchen" }),
    expect.objectContaining({ id: 2, claude_agent_id: null, start_folder: "/made-up/bakery" }),
  ]);
  expect(rowsOf(database, "turn").map((turn: Row): SQLOutputValue | undefined => turn.agent_id)).toEqual([1, 2]);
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

test("a session keeps each of its worktrees once, with a branch that was named before", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ worktrees: [aWorktree(), aWorktree({ path: "/made-up/sink", name: "sink" })] }));

  repository.save(
    aSection({ worktrees: [aWorktree({ name: "stove", branch: null, folderBeforeEntering: "/made-up/kitchen" })] }),
  );
  repository.save(aSection({ worktrees: [aWorktree({ path: "/made-up/sink", name: "sink", branch: "tap" })] }));

  expect(rowsOf(database, "session_worktree")).toEqual([
    expect.objectContaining({ name: "stove", branch: "worktree-oven", folder_before_entering: "/made-up/kitchen" }),
    expect.objectContaining({ name: "sink", branch: "tap" }),
  ]);
});

test("a copy of a transcript in another session takes nothing from the first and does not make it active", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ turns: [aTurn()], calls: [aCall()], requests: [aRequest()], apiErrors: [anApiError()] }));
  const contentsBefore: Record<string, Row[]> = contentsOf(database);

  repository.save(
    aSection({
      sessionId: "session-2",
      calls: [aCall({ turnIndex: null, time: new Date(100), model: "claude-example-2" })],
      requests: [aRequest({ turnIndex: null, model: "claude-example-2" })],
      apiErrors: [anApiError({ turnIndex: null, errorCode: "timeout" })],
    }),
  );

  const {
    agent,
    api_call: calls,
    api_request: requests,
    api_error: errors,
  }: Record<string, Row[]> = contentsOf(database);
  expect({ calls, requests, errors }).toEqual({
    calls: contentsBefore.api_call,
    requests: contentsBefore.api_request,
    errors: contentsBefore.api_error,
  });
  expect(agent).toEqual([
    expect.objectContaining({ session_id: 1, last_active_at: 5000 }),
    expect.objectContaining({ session_id: 2, last_active_at: null }),
  ]);
});

test.each([
  ["a turn", { turns: [aTurn({ time: new Date(8000) })] }, 8000],
  ["a prompt that started none", { turns: [aTurn({ promptRowUuid: "prompt-2", time: new Date(8000) })] }, 5000],
  ["a call", { calls: [aCall({ time: new Date(8000) })] }, 8000],
  ["a request", { requests: [aRequest({ time: new Date(8000) })] }, 8000],
  ["an error", { apiErrors: [anApiError({ time: new Date(8000) })] }, 8000],
  ["an earlier call", { calls: [aCall({ time: new Date(100) })] }, 5000],
  ["nothing that has a time", {}, 5000],
])(
  "an agent was last active at the latest time of what is saved for it, after %s",
  (_case: string, changes: Partial<TranscriptSection>, expected: number): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ turns: [aTurn()], apiErrors: [anApiError()] }));

    repository.save(aSection(changes));

    expect(rowsOf(database, "agent")).toEqual([expect.objectContaining({ last_active_at: expected })]);
  },
);

test.each([
  ["a call in a turn that was never saved", { calls: [aCall({ turnIndex: 9 })] }, "FOREIGN KEY constraint failed"],
  ["a time that is none", { calls: [aCall({ time: new Date(Number.NaN) })] }, "NOT NULL constraint failed"],
])(
  "a section with %s is not saved in part",
  (_case: string, changes: Partial<TranscriptSection>, message: string): void => {
    const { database, repository }: Store = emptyStore();
    const contentsBefore: Record<string, Row[]> = contentsOf(database);

    expect((): void => repository.save(aSection({ turns: [aTurn()], ...changes }))).toThrow(message);

    expect(contentsOf(database)).toEqual(contentsBefore);
  },
);

test.each([
  ["with a turn", aProgress()],
  ["inside a skipped line before the first turn", aProgress({ insideSkippedLine: true, runningTurnIndex: null })],
])("the progress of a file is found again by its ID, %s", (_case: string, progress: ReadingProgress): void => {
  const { repository }: Store = emptyStore();
  repository.save(aSection({ progress }));

  const found: ReadingProgress | null = repository.progressOf("41");

  expect(found).toEqual(progress);
});

test("a file of which nothing was read has no progress", (): void => {
  const { repository }: Store = emptyStore();
  repository.save(aSection());

  const found: ReadingProgress | null = repository.progressOf("42");

  expect(found).toBeNull();
});

test("a file that was moved has one progress, the last one", (): void => {
  const { database, repository }: Store = emptyStore();
  const moved: ReadingProgress = aProgress({ path: "/made-up/moved.jsonl", offset: 1, precedingHash: "hash-2" });
  repository.save(aSection());

  repository.save(aSection({ progress: moved }));

  expect(repository.progressOf("41")).toEqual(moved);
  expect(rowsOf(database, "transcript_file")).toHaveLength(1);
});

test("a file that takes the place of another one removes its progress and no other", (): void => {
  const { repository }: Store = emptyStore();
  const elsewhere: ReadingProgress = aProgress({ fileId: "43", path: "/made-up/elsewhere.jsonl" });
  const replacing: ReadingProgress = aProgress({ fileId: "42" });
  repository.save(aSection());
  repository.save(aSection({ progress: elsewhere }));

  repository.save(aSection({ progress: replacing }));

  expect(["41", "42", "43"].map((fileId: string): ReadingProgress | null => repository.progressOf(fileId))).toEqual([
    null,
    replacing,
    elsewhere,
  ]);
});

test("the calls of an agent are read in the order of time from the index, without a scan or a sort", (): void => {
  const { database }: Store = emptyStore();

  const plan: Row[] = database
    .prepare("EXPLAIN QUERY PLAN SELECT output_tokens FROM api_call WHERE agent_id = ? ORDER BY answered_at")
    .all(1);

  expect(plan.map((step: Row): SQLOutputValue | undefined => step.detail)).toEqual([
    "SEARCH api_call USING INDEX api_call_by_agent_and_time (agent_id=?)",
  ]);
});

function emptyStore(): Store {
  const database: DatabaseSync = openDatabase(join(temporaryFolder(), "history.db"));
  onTestFinished((): void => database.close());

  return { database, repository: new DatabaseSessionRepository(database) };
}

function contentsOf(database: DatabaseSync): Record<string, Row[]> {
  return Object.fromEntries(TABLES.map((table: Table): [Table, Row[]] => [table, rowsOf(database, table)]));
}

function rowsOf(database: DatabaseSync, table: Table): Row[] {
  return database
    .prepare(`SELECT * FROM ${table} ORDER BY 1, 2`)
    .all()
    .map((row: Row): Row => ({ ...row }));
}

function aSection(changes: Partial<TranscriptSection> = {}): TranscriptSection {
  return {
    sessionId: "session-1",
    agentId: null,
    start: null,
    turns: [],
    calls: [],
    requests: [],
    apiErrors: [],
    worktrees: [],
    progress: aProgress(),
    ...changes,
  };
}

function aStart(changes: Partial<AgentStart> = {}): AgentStart {
  return {
    time: new Date(1000),
    folder: "/made-up/bakery",
    branch: "main",
    version: "2.1.358",
    entrypoint: "cli",
    sessionKind: "bg",
    ...changes,
  };
}

/** A start that differs from {@link aStart} in every value. */
function anotherStart(time: number): AgentStart {
  return {
    time: new Date(time),
    folder: "/made-up/kitchen",
    branch: null,
    version: "2.1.359",
    entrypoint: "sdk",
    sessionKind: null,
  };
}

function aTurn(changes: Partial<Turn> = {}): Turn {
  return {
    turnIndex: 1,
    promptIndex: 1,
    promptRowUuid: "prompt-1",
    time: new Date(2000),
    origin: "human",
    promptSource: "typed",
    rowSource: "user",
    initialText: "Bake a cake",
    ...changes,
  };
}

function aRequest(changes: Partial<ApiRequest> = {}): ApiRequest {
  return {
    requestId: "request-1",
    turnIndex: 1,
    time: new Date(3000),
    model: "claude-example-1",
    source: "repl_main_thread",
    ...changes,
  };
}

function aCall(changes: Partial<ApiCall> = {}): ApiCall {
  return {
    messageId: "message-1",
    requestId: "request-1",
    turnIndex: 1,
    time: new Date(4000),
    model: "claude-example-1",
    stopReason: "end_turn",
    effort: "high",
    tokens: { uncachedInput: 11, output: 12, fiveMinuteCacheWrite: 13, oneHourCacheWrite: 14, cacheRead: 15 },
    thinkingTokens: 5,
    speed: "standard",
    processingPlace: "global",
    serviceTier: "priority",
    webSearches: 2,
    unknownUsageParts: ["message.usage.new_field"],
    ...changes,
  };
}

function anApiError(changes: Partial<ApiError> = {}): ApiError {
  return {
    rowUuid: "error-1",
    turnIndex: 1,
    requestId: "request-2",
    time: new Date(5000),
    errorCode: "overloaded",
    ...changes,
  };
}

function aWorktree(changes: Partial<SessionWorktree> = {}): SessionWorktree {
  return {
    path: "/made-up/bakery/.claude/worktrees/oven",
    name: "oven",
    branch: "worktree-oven",
    folderBeforeEntering: "/made-up/bakery",
    ...changes,
  };
}

function aProgress(changes: Partial<ReadingProgress> = {}): ReadingProgress {
  return {
    fileId: "41",
    path: "/made-up/session-1.jsonl",
    offset: 900,
    precedingHash: "hash-1",
    insideSkippedLine: false,
    readerVersion: 1,
    runningTurnIndex: 1,
    ...changes,
  };
}
