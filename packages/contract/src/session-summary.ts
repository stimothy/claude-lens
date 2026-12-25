import { SessionUsage } from "./session-usage";

/**
 * Whether a program runs the session now. It is `unknown` when that cannot be told, such as when Claude Code writes its
 * files in another way than the server knows.
 */
export type RunningState = "notRunning" | "running" | "unknown";

/** A model that answered calls of a session. */
export interface SessionModel {
  /** The ID of the model as Claude Code writes it, or `<withheld>` for all that do not look like a name. */
  id: string;
  /** What people call the model, or `null` when the server does not know the model. */
  name: string | null;
}

/** What a list of sessions shows of one. */
export interface SessionSummary {
  /** The ID that Claude Code gave the session. */
  id: string;
  /** The title that the user gave the session, or else the one that Claude Code made up. It is `null` without either. */
  title: string | null;
  /**
   * The folder of the project, with the worktrees below it counted as part of it. It is `null` as long as the server has
   * read no row that names a folder of the main conversation.
   */
  project: string | null;
  /**
   * When the session started, in the form of ISO 8601. It is `null` as long as no start of a known conversation was read,
   * also when `lastActiveAt` is known. How long the session ran is not known then.
   */
  startedAt: string | null;
  /**
   * When the session or one of its agents last did something, or started if it did nothing yet. It is `null` when nothing
   * with a time was read, and then `startedAt` is too.
   */
  lastActiveAt: string | null;
  /** Whether the session runs now. */
  running: RunningState;
  /** The models that answered, the one with the most calls first. */
  models: SessionModel[];
  /** How many calls the session has made, those of its agents included. */
  calls: number;
  /** What these calls have used. */
  usage: SessionUsage;
  /**
   * Whether the server knows that rows of the session are missing here, so that every figure can be too low. That is so
   * for one of two reasons: a part of a transcript could not be saved, or a transcript or the folder of its agents cannot
   * be opened or is a link. After a start or a pause of the reading, it can be `false` until the reading meets the obstacle
   * again. It says nothing of rows that are still to be read, which `activity` of the reading tells.
   */
  isIncomplete: boolean;
}

/** One page of the sessions, the one that was active last first. */
export interface SessionList {
  /** The sessions of the page. Those that have no time come last of all. */
  sessions: SessionSummary[];
  /** What to ask for as `before` to get the next page, or `null` when this is the last one. */
  next: string | null;
}
