import { TokenCounts } from "../../../pricing";

/**
 * An API call that was answered.
 *
 * Claude Code writes one call as several rows, one for each block of the answer, and each repeats the figures of the
 * whole call. Facts with the same `messageId` are therefore one call, and their figures must never be added up.
 */
export interface CallFact {
  /** Marks an answered call. */
  kind: "call";
  /** Identifies the call, across its rows and across copies of a transcript. */
  messageId: string;
  /** The `requestId` of the {@link RequestFact} that this call answers. */
  requestId: string | null;
  /** Which block of the answer the row holds, counted from 0. */
  blockIndex: number | null;
  /** When Claude Code wrote the row. The rows of one call differ in it, and the earliest is the time of the call. */
  time: Date;
  /**
   * The type of the agent that made the call, or `null` in the main conversation. The name is `<withheld>` when it does
   * not look like one.
   */
  agentType: string | null;
  /** The skill that Claude was following when it made the call, guarded as {@link CallFact.agentType} is. */
  skill: string | null;
  /** The model that answered, under the name that the API gives it. */
  model: string;
  /** Why the model stopped writing. */
  stopReason: string | null;
  /** The effort that the model was asked to put in. */
  effort: string | null;
  /** The tokens of the whole call, split by what they are billed as. */
  tokens: TokenCounts;
  /** How many of the output tokens the model spent on thinking. */
  thinkingTokens: number | null;
  /** The speed that the call was billed at. */
  speed: string | null;
  /** Where the call was processed, which the API calls the inference geography. */
  processingPlace: string | null;
  /** The tier that the API served the call under. */
  serviceTier: string | null;
  /** How many web searches the call made, each of which is billed beside the tokens. */
  webSearches: number | null;
  /** The tools that this row of the call asks for. Each row of a call holds others, so these can be added up. */
  toolCalls: ToolCall[];
  /**
   * The parts of the usage that the reading does not know, each by its path, such as `message.usage.new_field`.
   *
   * The call may have cost more or less than its figures say when there are any.
   */
  unknownUsageParts: string[];
}

/** What Claude asked a tool to do, without the text of it. */
export interface ToolCall {
  /** Identifies the tool call. Its {@link ToolResult} carries the same value. */
  toolUseId: string;
  /** The name of the tool, or `<withheld>` when it does not look like one. It is `null` when the row names none. */
  name: string | null;
  /**
   * The skill that a call of the tool `Skill` asks for, and `null` for every other tool.
   *
   * This is the one value that is taken from the input of a tool. It is `<withheld>` when it does not look like the name
   * of a skill.
   */
  skill: string | null;
  /** How long the input is: the length of the text that `JSON.stringify` makes of it. */
  inputSize: number | null;
}

/** What tools gave back to Claude. One row was only ever seen to hold one result. */
export interface ToolResultsFact {
  /** Marks the results of tools. */
  kind: "toolResults";
  /** The results, in the order of the row. */
  results: ToolResult[];
}

/** What one tool gave back, without the text of it. */
export interface ToolResult {
  /** The `toolUseId` of the {@link ToolCall} that this answers. */
  toolUseId: string;
  /** Whether the tool failed or was refused. */
  isError: boolean;
  /** How long the text of the result is: the `length` of the string, or of all its text parts together. */
  textSize: number | null;
  /** The parts of the result that are no text, such as an image. They are counted and not measured. */
  otherParts: PartCount[];
  /**
   * The agent that the tool call started, which makes the agent of this row its parent.
   *
   * Another tool could give back a field of the same name, so it holds only for a call of the tool `Agent`.
   */
  startedAgentId: string | null;
}

/** How many parts of one kind the result of a tool has. */
export interface PartCount {
  /** The kind in Claude Code's own words, such as `image`, or `<withheld>` when it does not look like a name. */
  kind: string;
  /** How many there are. */
  count: number;
}

/**
 * A request that Claude Code sent to the API.
 *
 * A request that no call answers has failed, was stopped or is still running. One row cannot tell which.
 */
export interface RequestFact {
  /** Marks a request. */
  kind: "request";
  /** Identifies the request. The call that answers it carries the same value. */
  requestId: string;
  /** The session that sent the request. */
  sessionId: string;
  /** The agent that sent the request, or `null` for the main conversation. */
  agentId: string | null;
  /** When the request was sent. */
  time: Date;
  /** The model that was asked. */
  model: string;
  /** Which part of Claude Code sent the request, such as `repl_main_thread` for the main conversation. */
  source: string;
}

/** An error that the API answered a request with. It is no call, and it has no tokens. */
export interface ApiErrorFact {
  /** Marks an error of the API. */
  kind: "apiError";
  /** The `requestId` of the {@link RequestFact} that failed. */
  requestId: string | null;
  /** The short name of the error, such as `overloaded`. */
  errorCode: string | null;
}
