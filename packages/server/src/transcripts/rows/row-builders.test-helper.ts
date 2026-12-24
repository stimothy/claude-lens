/** The session that every made-up row belongs to unless a test says otherwise. */
export const SESSION_ID = "00000000-0000-4000-8000-000000000001";

/** The agent that {@link writtenByAgent} makes the author of a row. */
export const AGENT_ID = "a0000000000000001";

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
  return { ...row, session_id: undefined, isSidechain: true, agentId: AGENT_ID, toolLimits: { tools: ["Read"] } };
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
