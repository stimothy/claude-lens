import { TokenCounts } from "../../pricing";
import { PositionedFact } from "./file-position";

/** A Git worktree that a session has worked in. */
export interface SessionWorktree {
  /** The session that the row names. */
  sessionId: string;
  /** The folder of the worktree. */
  path: string;
  /** The name that Claude Code gave the worktree. */
  name: string;
  /** The branch that the worktree was entered with. */
  branch: string | null;
  /** The folder that the session was in before it first entered a worktree, which tells its project. */
  folderBeforeEntering: string;
}

/** The title of a session. The last one of each source in the file is the title. */
export interface SessionTitle extends PositionedFact {
  /** The session that the row names. */
  sessionId: string;
  /** Whether Claude Code made the title up from the conversation or the user chose it. */
  source: "custom" | "generated";
  /** The title, or `null` when the reader holds it back, which also takes away a title that was saved before. */
  title: string | null;
}

/** A session that Claude Code names as one that this session derives from. It can be the session itself. */
export interface SessionOrigin extends PositionedFact {
  /** The session that holds the row. */
  sessionId: string;
  /** The session that the row names as the origin. */
  originSessionId: string;
  /** The kind of session in Claude Code's own words. */
  type: string | null;
  /** How this session derives from it in Claude Code's own words, such as `compact`. */
  via: string | null;
}

/** What a session has cost so far by Claude Code's own count. Each holds the whole total again. */
export interface CostTotal {
  /** The session that the row names. */
  sessionId: string;
  /** When Claude Code began to count. A total with another start is another count. */
  countedSince: Date | null;
  /** What all models together have cost, those without a readable name included. */
  costInDollars: number;
  /** Whether a model was used whose price Claude Code did not know, so that the cost is too low. */
  isCostIncomplete: boolean | null;
  /**
   * The part of each model.
   *
   * Leave out a model whose name the reader withheld. Two such models would be taken for one, and their cost is in the
   * total all the same.
   */
  models: ModelCost[];
}

/** What one model has used and cost in a session so far, by Claude Code's own count. */
export interface ModelCost {
  /** The model, under the name that Claude Code gives it. */
  model: string;
  /** The tokens, split as those of a call are. */
  tokens: TokenCounts;
  /** How many of the output tokens the model spent on thinking. */
  thinkingTokens: number | null;
  /** How many web searches the model made. */
  webSearches: number | null;
  /** What the tokens and the web searches cost. */
  costInDollars: number;
}
