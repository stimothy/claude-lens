import { RecordedCall } from "../figures/ledger/recorded-call";
import { ListPosition } from "./list-position";

/** The titles of a session. */
export interface SessionTitles {
  /** The title that the user gave it. */
  customTitle: string | null;
  /** The title that Claude Code made up. */
  generatedTitle: string | null;
}

/** What the history says about a session without a look at its calls. */
export interface SessionFacts extends SessionTitles {
  /** The key of the session in the history. */
  sessionKey: number;
  /** The ID that Claude Code gave the session. */
  sessionId: string;
  /** The folder that it was in before it first entered a worktree. */
  folderBeforeWorktree: string | null;
  /** The folder that its main conversation started in. */
  startFolder: string | null;
  /** When the first of its conversations started. */
  startedAt: Date | null;
  /** When one of its conversations last did something, or started if it has done nothing yet. */
  lastActiveAt: Date | null;
}

/** The session that another one was branched from. */
export interface OriginalFacts extends SessionTitles {
  /** The ID that Claude Code gave the session. */
  sessionId: string;
  /** Whether the history has the session. It has no titles otherwise. */
  isInHistory: boolean;
}

/** What the page of a single session needs beside the facts. */
export interface SessionExtent {
  /** How many agents it has started, of which at least a row was read. */
  agents: number;
  /** The last call of its main conversation. */
  lastMainCall: RecordedCall | null;
  /** How many rows of its transcripts were unknown or could not be read. */
  rowsNotUnderstood: number;
  /** The session that it was branched from, or `null` if it names none. */
  original: OriginalFacts | null;
}

/** The port to what the history says about sessions as a whole. Nothing can be saved through it. */
export interface OverviewRepository {
  /**
   * Finds the sessions that follow a place in the list, or those at its start.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  listAfter(position: ListPosition | null, limit: number): SessionFacts[];
  /**
   * Finds a session by the ID that Claude Code gave it, or `null` if the history has none.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  find(sessionId: string): SessionFacts | null;
  /**
   * Finds what else is told about a single session.
   *
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  extentOf(sessionKey: number): SessionExtent;
}
