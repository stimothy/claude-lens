import { RecordedCall } from "./recorded-call";

/** A conversation of a session: the main one, that of an agent, or that of the unknown agent. */
export interface Conversation {
  /** The key by which the history knows the agent. */
  agentKey: number;
  /** The ID that Claude Code gave the agent, or `null` for the main conversation. */
  agentId: string | null;
}

/** A place among the calls of several conversations, in which the calls of one follow those of another. */
export interface CallPosition {
  /** The key of the agent that made the call. */
  agentKey: number;
  /** When the call was answered, in milliseconds since 1970. */
  time: number;
  /** Tells calls of the same time apart. */
  callKey: number;
}

/** Calls of one conversation that follow each other, in the order of time. */
export interface ConversationPart {
  /** The key of the agent that made the calls. */
  agentKey: number;
  /** At least one call. */
  calls: RecordedCall[];
}

/** A part of the calls of several conversations. */
export interface CallSlice {
  /** What it holds of each conversation. A conversation without any is not among them. */
  parts: ConversationPart[];
  /** Where the next slice goes on, or `null` when this was the last one. */
  next: CallPosition | null;
}

/** The port to the calls in the history. Nothing can be saved through it, because the figures are only read. */
export interface CallRepository {
  /**
   * Finds the conversations of a session in the order of their keys. There are none when the history does not have it.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  conversationsOf(sessionId: string): Conversation[];
  /**
   * Finds the next calls of some conversations, one conversation after the other.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  sliceOf(agentKeys: readonly number[], after: CallPosition | null): CallSlice;
}
