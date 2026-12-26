import { TokenCounts } from "../../../pricing";

/** Which worktree a session works in from this row on. */
export interface WorktreeFact {
  /** Marks a change of the worktree. */
  kind: "worktree";
  /** The session that entered or left the worktree. */
  sessionId: string;
  /** The worktree, or `null` when the session works in none. */
  worktree: Worktree | null;
}

/** A Git worktree that a session works in. */
export interface Worktree {
  /** The folder that the session was in before it first entered a worktree. */
  folderBeforeEntering: string;
  /** The folder of the worktree. */
  path: string;
  /** The name that Claude Code gave the worktree. */
  name: string;
  /** The branch that the worktree was entered with, or `null` when the row names none. */
  branch: string | null;
}

/**
 * As which type of agent the main conversation runs, when it was started as one.
 *
 * Claude Code repeats the row many times and gives it no time, so the last one in the order of the file holds.
 */
export interface MainAgentFact {
  /** Marks the type of agent of the main conversation. */
  kind: "mainAgent";
  /** The session that the main conversation belongs to. */
  sessionId: string;
  /** The type of the agent, or `<withheld>` when it does not look like the name of one. */
  agentType: string;
}

/**
 * Which sessions Claude Code says that this one derives from.
 *
 * After a compaction the row names the session itself, and in a branched session the one that it was made of. What any
 * other origin means is not known.
 */
export interface DerivedFromFact {
  /** Marks a list of sessions that this one derives from. */
  kind: "derivedFrom";
  /** The session that holds the row. */
  sessionId: string;
  /** The sessions that the row names, in its order. */
  sessions: NamedSession[];
}

/** One of the sessions that a session derives from, as Claude Code names it. */
export interface NamedSession {
  /** The ID that the row names, which can be that of the session that holds the row. */
  id: string;
  /** The kind of session in Claude Code's own words, or `<withheld>` when it does not look like a name. */
  type: string | null;
  /** How this session derives from it in Claude Code's own words, such as `compact`, guarded like the type. */
  via: string | null;
}

/**
 * The title of a session.
 *
 * Claude Code repeats the row many times and gives it no time, so the last one of each source in the order of the file is
 * the title.
 */
export interface TitleFact {
  /** Marks a title. */
  kind: "title";
  /** The session that has the title. */
  sessionId: string;
  /** The title itself. */
  title: string;
  /** Whether Claude Code made the title up from the conversation or the user chose it. */
  source: "custom" | "generated";
}

/**
 * What a session has cost so far by Claude Code's own count, its agents and background requests included.
 *
 * Each row holds the whole total again, so rows are never added up. The row has no time, and the last one in the order of
 * the file is the newest.
 */
export interface CostTotalFact {
  /** Marks a total of Claude Code. */
  kind: "costTotal";
  /** The session that the total is of. */
  sessionId: string;
  /** When Claude Code began to count. A total with another start leaves out what was counted before. */
  countedSince: Date | null;
  /** What all models together have cost. */
  costInDollars: number;
  /** Whether a model was used whose price Claude Code did not know, so that the cost is too low. */
  isCostIncomplete: boolean | null;
  /** The part of each model. */
  models: ModelCostTotal[];
}

/** What one model has used and cost in a session so far, by Claude Code's own count. */
export interface ModelCostTotal {
  /** The model, or `null` when its name does not look like one. Several models of a total can lack their name so. */
  model: string | null;
  /** The tokens, split as those of a call are. */
  tokens: TokenCounts;
  /** How many of the output tokens the model spent on thinking. */
  thinkingTokens: number | null;
  /** How many web searches the model made. */
  webSearches: number | null;
  /** What the tokens and the web searches cost. */
  costInDollars: number;
}
