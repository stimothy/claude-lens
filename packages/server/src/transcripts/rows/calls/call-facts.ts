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
  /**
   * The parts of the usage that the reading does not know, each by its path, such as `message.usage.new_field`.
   *
   * The call may have cost more or less than its figures say when there are any.
   */
  unknownUsageParts: string[];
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
