import { ApiCall } from "./calls/api-call";
import { ApiError, ApiRequest } from "./calls/api-request";
import { ToolCall, ToolResult } from "./calls/tool-call";
import { Compaction } from "./conversation/compaction";
import { RunningTurn } from "./conversation/conversation-fact";
import { Message } from "./conversation/message";
import { Recap } from "./conversation/recap";
import { Turn } from "./conversation/turn";
import { TurnEnd } from "./conversation/turn-end";
import { FactOwner } from "./fact-owner";
import { ReadingProgress } from "./reading-progress";
import { AgentFile, AgentStart } from "./session/agent-start";
import { CostTotal, ModelCost, SessionOrigin, SessionTitle, SessionWorktree } from "./session/session-facts";
import { TranscriptSection } from "./transcript-section";

/** The main conversation of `session-1`, which everything belongs to unless a test says otherwise. */
export const MAIN: FactOwner = mainOf("session-1");

/** The agent `agent-1` of the same session. */
export const AGENT: FactOwner = agentOf("session-1", "agent-1");

/** The unknown agent of the same session. */
export const UNKNOWN: FactOwner = unknownOf("session-1");

/** Turn 1 of the main conversation, which {@link aTurn} starts. */
export const FIRST_TURN: RunningTurn = { owner: MAIN, turnIndex: 1 };

/** The main conversation of a session. */
export function mainOf(sessionId: string): FactOwner {
  return FactOwner.ofConversationRow(
    { sessionId, agentId: null, isSidechain: false, isAgentInDoubt: false },
    { sessionId, agentId: null },
  );
}

/** The unknown agent of a session. */
export function unknownOf(sessionId: string): FactOwner {
  return FactOwner.ofConversationRow(
    { sessionId, agentId: null, isSidechain: null, isAgentInDoubt: false },
    { sessionId, agentId: null },
  );
}

/** An agent of a session that a row names. */
export function agentOf(sessionId: string, agentId: string): FactOwner {
  return FactOwner.ofConversationRow(
    { sessionId, agentId, isSidechain: true, isAgentInDoubt: false },
    { sessionId, agentId },
  );
}

/** A section of the main conversation of `session-1` that says nothing but how far the file was read. */
export function aSection(changes: Partial<TranscriptSection> = {}): TranscriptSection {
  return {
    sessionId: "session-1",
    agentId: null,
    starts: [],
    agentTypes: [],
    mainAgentTypes: [],
    turns: [],
    messages: [],
    turnEnds: [],
    compactions: [],
    recaps: [],
    calls: [],
    toolCalls: [],
    toolResults: [],
    requests: [],
    apiErrors: [],
    worktrees: [],
    titles: [],
    origins: [],
    costTotals: [],
    progress: aProgress(),
    ...changes,
  };
}

/** A section with one of everything, all of the main conversation and its first turn. */
export function aFullSection(): TranscriptSection {
  return aSection({
    starts: [aStart()],
    agentTypes: [{ owner: AGENT, agentType: "baker", position: 3 }],
    mainAgentTypes: [{ sessionId: "session-1", agentType: "head-baker", position: 4 }],
    turns: [aTurn()],
    messages: [aMessage()],
    turnEnds: [aTurnEnd()],
    compactions: [aCompaction()],
    recaps: [aRecap()],
    calls: [aCall()],
    toolCalls: [aToolCall()],
    toolResults: [aToolResult()],
    requests: [aRequest()],
    apiErrors: [anApiError()],
    worktrees: [aWorktree()],
    titles: [aTitle()],
    origins: [anOrigin()],
    costTotals: [aCostTotal()],
    progress: aProgress({ problems: [{ kind: "unknownRow", name: "new-row", rowCount: 2 }] }),
  });
}

/** How the main conversation started. */
export function aStart(changes: Partial<AgentStart> = {}): AgentStart {
  return {
    owner: MAIN,
    isFromCopy: false,
    time: new Date(1000),
    folder: "/made-up/bakery",
    branch: "main",
    version: "2.1.358",
    entrypoint: "cli",
    sessionKind: "bg",
    ...changes,
  };
}

/** The first turn of the main conversation. */
export function aTurn(changes: Partial<Turn> = {}): Turn {
  return {
    owner: MAIN,
    turnIndex: 1,
    ownIndex: 1,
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

/** The prompt that starts {@link aTurn}. */
export function aMessage(changes: Partial<Message> = {}): Message {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    time: new Date(2000),
    rowUuid: "prompt-1",
    kind: "prompt",
    origin: "human",
    promptSource: "typed",
    rowSource: "user",
    ownPosition: { turnIndex: 1, promptIndex: 6 },
    followsRowUuid: "row-0",
    ...changes,
  };
}

/** The end of {@link aTurn}. */
export function aTurnEnd(changes: Partial<TurnEnd> = {}): TurnEnd {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    time: new Date(4500),
    rowUuid: "end-1",
    durationInMilliseconds: 2500,
    ...changes,
  };
}

/** A compaction in {@link aTurn}. */
export function aCompaction(changes: Partial<Compaction> = {}): Compaction {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    time: new Date(4400),
    rowUuid: "compaction-1",
    trigger: "auto",
    tokensBefore: 900,
    tokensAfter: 100,
    droppedTokensSoFar: 1500,
    durationInMilliseconds: 70,
    wasPrepared: true,
    ...changes,
  };
}

/** A recap after {@link aTurn}. */
export function aRecap(changes: Partial<Recap> = {}): Recap {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    time: new Date(9000),
    rowUuid: "recap-1",
    text: "The cake is in the oven.",
    ...changes,
  };
}

/** A call in {@link aTurn}. */
export function aCall(changes: Partial<ApiCall> = {}): ApiCall {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    messageId: "message-1",
    requestId: "request-1",
    time: new Date(4000),
    model: "claude-example-1",
    skill: "bakery:knead",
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

/** A tool call of {@link aCall} that starts an agent. */
export function aToolCall(changes: Partial<ToolCall> = {}): ToolCall {
  return { toolUseId: "tool-1", messageId: "message-1", name: "Agent", skill: null, inputSize: 40, ...changes };
}

/** What {@link aToolCall} gave back. */
export function aToolResult(changes: Partial<ToolResult> = {}): ToolResult {
  return {
    toolUseId: "tool-1",
    owner: MAIN,
    time: new Date(4300),
    isError: false,
    textSize: 200,
    otherParts: [{ kind: "image", count: 1 }],
    startedAgentId: "agent-1",
    ...changes,
  };
}

/** The request that {@link aCall} answers. */
export function aRequest(changes: Partial<ApiRequest> = {}): ApiRequest {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    requestId: "request-1",
    time: new Date(3000),
    model: "claude-example-1",
    source: "repl_main_thread",
    ...changes,
  };
}

/** An error in {@link aTurn}. */
export function anApiError(changes: Partial<ApiError> = {}): ApiError {
  return {
    owner: MAIN,
    turn: FIRST_TURN,
    rowUuid: "error-1",
    requestId: "request-2",
    time: new Date(5000),
    errorCode: "overloaded",
    ...changes,
  };
}

/** A worktree that `session-1` worked in. */
export function aWorktree(changes: Partial<SessionWorktree> = {}): SessionWorktree {
  return {
    sessionId: "session-1",
    path: "/made-up/bakery/.claude/worktrees/oven",
    name: "oven",
    branch: "worktree-oven",
    folderBeforeEntering: "/made-up/bakery",
    ...changes,
  };
}

/** The title that the user gave `session-1`. */
export function aTitle(changes: Partial<SessionTitle> = {}): SessionTitle {
  return { sessionId: "session-1", source: "custom", title: "Cakes", position: 7, ...changes };
}

/** A session that `session-1` derives from. */
export function anOrigin(changes: Partial<SessionOrigin> = {}): SessionOrigin {
  return {
    sessionId: "session-1",
    originSessionId: "session-0",
    type: "claude_code_session",
    via: "compact",
    position: 8,
    ...changes,
  };
}

/** What `session-1` has cost. */
export function aCostTotal(changes: Partial<CostTotal> = {}): CostTotal {
  return {
    sessionId: "session-1",
    countedSince: new Date(900),
    costInDollars: 1.25,
    isCostIncomplete: false,
    models: [aModelCost()],
    ...changes,
  };
}

/** The part of one model in {@link aCostTotal}. */
export function aModelCost(changes: Partial<ModelCost> = {}): ModelCost {
  return {
    model: "claude-example-1",
    tokens: { uncachedInput: 21, output: 22, fiveMinuteCacheWrite: 23, oneHourCacheWrite: 24, cacheRead: 25 },
    thinkingTokens: 6,
    webSearches: 3,
    costInDollars: 1.125,
    ...changes,
  };
}

/** The small file of `agent-1`. */
export function anAgentFile(changes: Partial<AgentFile> = {}): AgentFile {
  return {
    sessionId: "session-1",
    agentId: "agent-1",
    agentType: "baker",
    description: "Count the sacks",
    toolUseId: "tool-1",
    depth: 1,
    ...changes,
  };
}

/** How far the transcript of the main conversation of `session-1` was read. */
export function aProgress(changes: Partial<ReadingProgress> = {}): ReadingProgress {
  return {
    fileId: "41",
    path: "/made-up/session-1.jsonl",
    offset: 900,
    precedingHash: "hash-1",
    insideSkippedLine: false,
    readerVersion: 1,
    runningTurn: null,
    readRows: 12,
    problems: [],
    ...changes,
  };
}
