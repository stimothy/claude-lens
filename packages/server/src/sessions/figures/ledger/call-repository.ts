import { RecordedCall } from "./recorded-call";

/** A place among the calls of a session, which are in no order of time: the calls of one agent follow those of another. */
export interface CallPosition {
  /** The key of the agent that made the call. */
  agentKey: number;
  /** When the call was answered, in milliseconds since 1970. */
  time: number;
  /** Tells calls of the same time apart. */
  callKey: number;
}

/** A part of the calls of a session. */
export interface CallSlice {
  /** The calls, of which there are none when no more follow. */
  calls: RecordedCall[];
  /** Where the next slice goes on, or `null` when this was the last one. */
  next: CallPosition | null;
}

/** The first and the last moment at which a session got an answer. */
export interface CallSpan {
  /** When the first call was answered. */
  first: Date;
  /** When the last call was answered. */
  last: Date;
}

/** The port to the calls in the history. Nothing can be saved through it, because the figures are only read. */
export interface CallRepository {
  /**
   * Finds the next calls of a session, its agents' included, up to a moment or up to the last one.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  sliceOf(sessionId: string, after: CallPosition | null, until: Date | null): CallSlice;
  /**
   * Finds when a session got its first and its last answer, or `null` when it got none.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  spanOf(sessionId: string): CallSpan | null;
}
