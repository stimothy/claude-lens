/** The session that every made-up row belongs to unless a test says otherwise. */
export const SESSION_ID = "00000000-0000-4000-8000-000000000001";

/** The agent that {@link writtenByAgent} makes the author of a row. */
export const AGENT_ID = "a0000000000000001";

/** The type of the agent that {@link writtenByAgent} makes the author of a row. */
export const AGENT_TYPE = "baker";

/** The folder that the made-up session starts in. */
export const FOLDER = "/home/ada/bakery";

const VERSION = "2.1.358";
const TIME = "2026-01-15T10:00:00.000Z";
const PROMPT_ID = "00000000-0000-4000-8000-000000000002";
const REQUEST_ID = "00000000-0000-4000-8000-000000000003";
const MODEL = "claude-example-1";

/** A row as an object, before it is written as a line of a transcript. A field that is `undefined` is left out. */
export type MadeUpRow = Readonly<Record<string, unknown>>;

/** What a test changes in the row of a call, at each of the levels that the reading looks at. */
export interface CallRowChanges {
  /** Fields of the row itself. */
  row?: MadeUpRow;
  /** Fields of the message that the row holds. */
  message?: MadeUpRow;
  /** Fields of the usage that the message holds. */
  usage?: MadeUpRow;
}

/** Writes a row as Claude Code does, as one line of JSON. */
export function rowLine(row: MadeUpRow): string {
  return JSON.stringify(row);
}

/** Makes fields that a test needs only for their names. What they hold is made up and has no meaning. */
export function fieldsNamed(...names: string[]): MadeUpRow {
  return Object.fromEntries(names.map((name: string): [string, string] => [name, "made up"]));
}

/** Turns a row of the main conversation into one from the transcript of an agent. */
export function writtenByAgent(row: MadeUpRow): MadeUpRow {
  const agentType: MadeUpRow = row.type === "assistant" ? { attributionAgent: AGENT_TYPE } : {};

  return {
    ...agentType,
    ...row,
    session_id: undefined,
    isSidechain: true,
    agentId: AGENT_ID,
    toolLimits: { tools: ["Read"] },
  };
}

/**
 * Turns a row into the copy of it that Claude Code writes into the transcript of a branched session. The row needs its own
 * `sessionId` and `uuid`, which the copy says it comes from.
 */
export function copiedInto(sessionId: string, row: MadeUpRow): MadeUpRow {
  const request: MadeUpRow = row.type === "assistant" ? { requestSessionId: row.sessionId } : {};

  return { ...row, ...request, sessionId, forkedFrom: { sessionId: row.sessionId, messageUuid: row.uuid } };
}

/** Makes one of the rows of an answered call. Claude Code writes such a row for each block of the answer. */
export function callRow(changes: CallRowChanges = {}): MadeUpRow {
  const usage: MadeUpRow = {
    input_tokens: 1000,
    cache_creation_input_tokens: 500,
    cache_read_input_tokens: 8000,
    output_tokens: 300,
    output_tokens_details: { thinking_tokens: 120 },
    server_tool_use: { web_search_requests: 0, web_fetch_requests: 0 },
    service_tier: "standard",
    cache_creation: { ephemeral_5m_input_tokens: 400, ephemeral_1h_input_tokens: 100 },
    inference_geo: "global",
    iterations: [callIteration()],
    speed: "standard",
    fallback_credit: null,
    ...changes.usage,
  };
  const message: MadeUpRow = {
    model: MODEL,
    id: "msg_made_up_1",
    type: "message",
    role: "assistant",
    content: [{ type: "text", text: "The oven is warm." }],
    container: null,
    stop_reason: "end_turn",
    stop_sequence: null,
    stop_details: null,
    input_transformations: [],
    context_management: null,
    diagnostics: null,
    usage,
    ...changes.message,
  };

  return {
    ...conversationFields(),
    type: "assistant",
    message,
    apiBlockIndex: 0,
    requestId: "req_made_up_1",
    requestRef: REQUEST_ID,
    requestedModel: MODEL,
    promptCacheRequested: "5m",
    advisorModel: MODEL,
    effort: "high",
    perTurnEffort: "high",
    madeBy: "model",
    serverClassifierRequest: "made-up-classifier-request",
    session_id: SESSION_ID,
    ...changes.row,
  };
}

/** Makes one entry of the `iterations` in the usage of a call, with the token counts of {@link callRow}. */
export function callIteration(changes: MadeUpRow = {}): MadeUpRow {
  return {
    type: "message",
    input_tokens: 1000,
    output_tokens: 300,
    cache_read_input_tokens: 8000,
    cache_creation_input_tokens: 500,
    cache_creation: { ephemeral_5m_input_tokens: 400, ephemeral_1h_input_tokens: 100 },
    ...changes,
  };
}

/** Makes the block of an answer that asks for a tool. It goes into the `content` of the message of {@link callRow}. */
export function toolCallBlock(changes: MadeUpRow = {}): MadeUpRow {
  return {
    type: "tool_use",
    id: "toolu_made_up_1",
    name: "Bash",
    input: { command: "count rolls" },
    caller: { type: "direct" },
    ...changes,
  };
}

/**
 * Makes the row of a request that ended in an error of the API.
 *
 * No real row of this kind was seen. The shape follows public reports, as docs/design/0007-transcripts.md says.
 */
export function apiErrorRow(changes: MadeUpRow = {}): MadeUpRow {
  return callRow({
    message: {
      model: "<synthetic>",
      content: [{ type: "text", text: "API Error: the bakery is closed." }],
      stop_reason: "stop_sequence",
      stop_sequence: "",
    },
    usage: {
      input_tokens: 0,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      output_tokens: 0,
      output_tokens_details: { thinking_tokens: 0 },
      cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 },
      iterations: [],
    },
    row: { isApiErrorMessage: true, error: "overloaded", ...changes },
  });
}

/** Makes the row that Claude Code writes when it sends a request to the API, whether or not an answer comes. */
export function requestRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    type: "api-request",
    sessionId: SESSION_ID,
    id: REQUEST_ID,
    timestamp: TIME,
    version: VERSION,
    querySource: "repl_main_thread",
    shapeHash: "made-up-shape",
    params: {
      model: MODEL,
      betas: [],
      max_tokens: 64000,
      thinking: { type: "adaptive", display: "summarized" },
      context_management: { edits: [] },
      output_config: { effort: "high" },
    },
    thread: { type: "made-up-thread", previous_message_id: "msg_made_up_0" },
    echoWireToolInputs: false,
    keep: 0,
    tail: ["made-up-hash"],
    account: "made-up-account",
    cacheControl: [{ path: [], value: {} }],
    requestDigest: "made-up-digest",
    ...changes,
  };
}

/** Makes the row of a prompt that the user typed and that starts the first turn of the session. */
export function promptRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    type: "user",
    promptId: PROMPT_ID,
    message: { role: "user", content: "Bake a dozen rolls." },
    permissionMode: "default",
    promptSource: "typed",
    origin: { kind: "human" },
    turnPosition: { promptIndex: 1, turnIndex: 1 },
    turnOrigin: "human",
    turnPromptId: PROMPT_ID,
    ...changes,
  };
}

/** Makes the row that opens the transcript of an agent: the prompt that its parent gave it. */
export function agentPromptRow(changes: MadeUpRow = {}): MadeUpRow {
  return writtenByAgent({
    ...conversationFields(),
    parentUuid: null,
    type: "user",
    promptId: PROMPT_ID,
    message: { role: "user", content: "Count the flour sacks." },
    rowSource: "recorded",
    brief: "Count sacks",
    ...changes,
  });
}

/** Makes the row that holds the summary of a compacted conversation, which Claude Code writes as a user's message. */
export function compactionSummaryRow(changes: MadeUpRow = {}): MadeUpRow {
  return promptRow({
    message: { role: "user", content: "So far, a dozen rolls were baked." },
    permissionMode: undefined,
    promptSource: undefined,
    origin: undefined,
    turnOrigin: "peer",
    isCompactSummary: true,
    isVisibleInTranscriptOnly: true,
    session_id: SESSION_ID,
    slug: "made-up-slug",
    ...changes,
  });
}

/** Makes the row that hands the result of a tool back to Claude, which Claude Code writes as a user's message. */
export function toolResultRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    type: "user",
    promptId: PROMPT_ID,
    message: {
      role: "user",
      content: [{ type: "tool_result", tool_use_id: "toolu_made_up_1", content: "12 rolls", is_error: false }],
    },
    sourceToolAssistantUUID: "00000000-0000-4000-8000-00000000000b",
    permissionDecision: { decision: "allow", source: "made-up-source" },
    toolResultScreened: true,
    toolUseResult: { stdout: "12 rolls" },
    session_id: SESSION_ID,
    ...changes,
  };
}

/** Makes the row of something that Claude Code adds to the conversation itself. A main transcript opens with one. */
export function attachmentRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    parentUuid: null,
    type: "attachment",
    attachment: { type: "date" },
    ...changes,
  };
}

/** Makes the row that says how long a turn took. */
export function turnDurationRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    type: "system",
    subtype: "turn_duration",
    durationMs: 65000,
    messageCount: 12,
    isMeta: true,
    ...changes,
  };
}

/** Makes the row of a message that arrived while Claude was working. The changes apply to what it says of the message. */
export function queuedMessageRow(changes: MadeUpRow = {}): MadeUpRow {
  return attachmentRow({
    attachment: {
      type: "queued_command",
      prompt: "The oven is free.",
      source_uuid: "00000000-0000-4000-8000-00000000000d",
      delivery_id: "00000000-0000-4000-8000-00000000000e",
      commandMode: "prompt",
      origin: { kind: "peer" },
      timestamp: TIME,
      ...changes,
    },
    rendered: "The oven is free.",
    renderedRole: "user",
  });
}

/** Makes the row of an earlier prompt of the user that is handed down to an agent, with which its transcript begins. */
export function forwardedPromptRow(changes: MadeUpRow = {}): MadeUpRow {
  return writtenByAgent(
    queuedMessageRow({
      origin: { kind: "unclassified" },
      forwardedIntent: { lineage: "made up", source: "made up" },
      ...changes,
    }),
  );
}

/** Makes the row of a command that Claude Code ran itself. A branched session has such rows of its own. */
export function localCommandRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    type: "system",
    subtype: "local_command",
    content: "Branched the conversation",
    level: "info",
    isMeta: false,
    ...changes,
  };
}

/** Makes the row that marks where a conversation was compacted. The changes apply to what it says of the compaction. */
export function compactionRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    parentUuid: null,
    logicalParentUuid: "00000000-0000-4000-8000-00000000000b",
    type: "system",
    subtype: "compact_boundary",
    content: "Conversation compacted",
    level: "info",
    slug: "made-up-slug",
    compactMetadata: {
      trigger: "auto",
      preTokens: 160000,
      postTokens: 12000,
      cumulativeDroppedTokens: 148000,
      durationMs: 45000,
      preCompactDiscoveredTools: ["Read"],
      preCompactOrganizations: ["made-up-organization"],
      preCompactOrganizationsCoverStart: true,
      preservedMessages: { allUuids: [], anchorUuid: "made-up-row", uuids: [] },
      preservedSegment: { anchorUuid: "made-up-row", headUuid: "made-up-row", tailUuid: "made-up-row" },
      ...changes,
    },
  };
}

/** Makes the row that holds a recap for a user who was away. */
export function recapRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    ...conversationFields(),
    type: "system",
    subtype: "away_summary",
    content: "A dozen rolls are baked. Next is the bread.",
    isMeta: true,
    ...changes,
  };
}

/** Makes the row that says as which type of agent the main conversation runs. */
export function mainAgentRow(changes: MadeUpRow = {}): MadeUpRow {
  return { type: "agent-setting", sessionId: SESSION_ID, agentSetting: AGENT_TYPE, ...changes };
}

/** Makes the row that lists the sessions that this one derives from. After a compaction that is the session itself. */
export function derivedFromRow(changes: MadeUpRow = {}): MadeUpRow {
  const sessions: MadeUpRow[] = [{ id: SESSION_ID, type: "claude_code_session", via: "compact" }];

  return { type: "derived-from", sessionId: SESSION_ID, v: 1, sessions, ...changes };
}

/** Makes the row that holds the title that Claude Code gave the session. */
export function generatedTitleRow(changes: MadeUpRow = {}): MadeUpRow {
  return { type: "ai-title", sessionId: SESSION_ID, aiTitle: "Bake a dozen rolls", ...changes };
}

/** Makes the row that holds the title that the user gave the session. */
export function customTitleRow(changes: MadeUpRow = {}): MadeUpRow {
  return { type: "custom-title", sessionId: SESSION_ID, customTitle: "Rolls for Monday", ...changes };
}

/** Makes the row in which Claude Code keeps what the session has cost so far, all of it by one model. */
export function costTotalRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    type: "cost-state",
    sessionId: SESSION_ID,
    startTime: Date.parse(TIME),
    totalCostUSD: 1.25,
    totalAPIDuration: 60000,
    totalAPIDurationWithoutRetries: 59000,
    totalToolDuration: 5000,
    totalDuration: 90000,
    totalLinesAdded: 12,
    totalLinesRemoved: 3,
    hasUnknownModelCost: false,
    modelUsage: { [MODEL]: modelUsage() },
    ...changes,
  };
}

/** Makes what the row of {@link costTotalRow} says of one model. */
export function modelUsage(changes: MadeUpRow = {}): MadeUpRow {
  return {
    inputTokens: 1000,
    outputTokens: 300,
    thinkingTokens: 120,
    cacheReadInputTokens: 8000,
    cacheCreationInputTokens: 500,
    cacheCreationEphemeral5mInputTokens: 400,
    cacheCreationEphemeral1hInputTokens: 100,
    webSearchRequests: 0,
    costUSD: 1.25,
    ...changes,
  };
}

/** Makes the row that says that the session works in a worktree. The changes apply to what it says of the worktree. */
export function worktreeRow(changes: MadeUpRow = {}): MadeUpRow {
  return {
    type: "worktree-state",
    sessionId: SESSION_ID,
    worktreeSession: {
      originalCwd: FOLDER,
      preEnterOriginalCwd: FOLDER,
      worktreePath: `${FOLDER}/.claude/worktrees/new-oven`,
      worktreeName: "new-oven",
      worktreeBranch: "feat/new-oven",
      sessionId: SESSION_ID,
      extensionRoot: FOLDER,
      enteredExisting: true,
      ...changes,
    },
  };
}

/** Makes the row that says that the session works in no worktree, as after leaving one. */
export function noWorktreeRow(): MadeUpRow {
  return { type: "worktree-state", sessionId: SESSION_ID, worktreeSession: null };
}

function conversationFields(): MadeUpRow {
  return {
    parentUuid: "00000000-0000-4000-8000-00000000000b",
    isSidechain: false,
    uuid: "00000000-0000-4000-8000-00000000000c",
    timestamp: TIME,
    sessionKind: "bg",
    userType: "external",
    entrypoint: "cli",
    cwd: FOLDER,
    sessionId: SESSION_ID,
    version: VERSION,
    gitBranch: "main",
    dataFlowOn: false,
  };
}
