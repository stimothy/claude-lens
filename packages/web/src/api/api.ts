import { ReadingState, SessionList, StopAnswer } from "@claude-lens/contract";

/** Which part of the list of sessions is asked for. */
export interface SessionListPlace {
  /** The `next` of an earlier answer, whose form only the server knows, or `null` for the newest sessions. */
  before: string | null;
  /** How many sessions the answer holds at most. */
  limit: number;
}

/**
 * The port to the server. Each method sends one request and gives back a checked answer. When there is none, it fails with
 * one of the errors in `api-errors.ts`, which say what a page can do about it.
 */
export interface Api {
  /** Asks for a part of the list of sessions, the one that was active last first. */
  sessions(place: SessionListPlace): Promise<SessionList>;
  /** Asks how the reading of the transcripts goes. */
  reading(): Promise<ReadingState>;
  /** Asks the server to stop. It answers before it does. */
  stop(): Promise<StopAnswer>;
}
