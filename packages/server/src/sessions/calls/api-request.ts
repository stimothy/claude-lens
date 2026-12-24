import { ConversationFact } from "../conversation/conversation-fact";

/** A request that was sent to the API. One that no call answers has failed, was stopped or is still running. */
export interface ApiRequest extends ConversationFact {
  /** Identifies the request. */
  requestId: string;
  /** The model that was asked. */
  model: string;
  /** Which part of Claude Code sent the request, such as `repl_main_thread`. */
  source: string;
}

/** An error that the API answered a request with. */
export interface ApiError extends ConversationFact {
  /** Identifies the error, by the ID of its row. */
  rowUuid: string;
  /** The request that failed, where the transcript says so. */
  requestId: string | null;
  /** The short name of the error, such as `overloaded`. */
  errorCode: string | null;
}
