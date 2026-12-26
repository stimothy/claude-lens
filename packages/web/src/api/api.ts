import {
  ReadingState,
  SessionDetails,
  SessionList,
  SessionSeries,
  SettingsOverview,
  StopAnswer,
} from "@claude-lens/contract";

/** Which part of the list of sessions is asked for. */
export interface SessionListPlace {
  /** The `next` of an earlier answer, whose form only the server knows, or `null` for the newest sessions. */
  before: string | null;
  /** How many sessions the answer holds at most. */
  limit: number;
}

/** What is asked for of the calls of a session over time. */
export interface SeriesQuestion {
  /** The ID that Claude Code gave the session. */
  id: string;
  /** Into how many stretches of time the server divides the session at most. */
  points: number;
}

/**
 * The port to the server. Each method sends one request and gives back a checked answer. When there is none, it fails with
 * one of the errors in `api-errors.ts`, which say what a page can do about it.
 */
export interface Api {
  /** Asks for a part of the list of sessions, the one that was active last first. */
  sessions(place: SessionListPlace): Promise<SessionList>;
  /**
   * Asks for one session as a whole.
   *
   * @returns `null` when the server does not know the session, which is an answer like any other: Claude Code may have only
   * just begun it.
   */
  session(id: string): Promise<SessionDetails | null>;
  /**
   * Asks for the calls of one session over time.
   *
   * @returns `null` when the server does not know the session, as for the session as a whole.
   */
  series(question: SeriesQuestion): Promise<SessionSeries | null>;
  /** Asks how the reading of the transcripts goes. */
  reading(): Promise<ReadingState>;
  /** Asks what the settings of Claude Code say of auto-compact, and how large the history is. */
  settings(): Promise<SettingsOverview>;
  /** Asks the server to stop. It answers before it does. */
  stop(): Promise<StopAnswer>;
}
