/** A message that Claude was sent as a prompt, by the user, by another agent or by Claude Code itself. */
export interface PromptFact {
  /** Marks a prompt. */
  kind: "prompt";
  /**
   * The turn that Claude Code sent the prompt with, or `null` when the row names none.
   *
   * Several prompts can have the same position. The turn is known by its `turnIndex`, and the first of its prompts in the
   * order of the file starts it.
   */
  turnPosition: TurnPosition | null;
  /** Whether the row holds the summary that follows a compaction, which starts no turn. */
  isCompactionSummary: boolean;
  /** Who sent the prompt, in Claude Code's own words, such as `human`, `peer` or `task-notification`. */
  origin: string | null;
  /** How the prompt came in, in Claude Code's own words, such as `typed` or `queued`. */
  promptSource: string | null;
  /** What wrote the row, in Claude Code's own words, such as `harness` for a note of Claude Code itself. */
  rowSource: string | null;
  /**
   * The text of a prompt of turn 1 of the main conversation, and `null` for every other prompt.
   *
   * One row cannot tell whether it is the first of its turn. The caller therefore keeps only the first text of a session
   * in the order of the file, and drops every other before anything is saved or shown.
   */
  initialText: string | null;
}

/** Where a turn stands in its session, as Claude Code counts it. */
export interface TurnPosition {
  /** The number of the turn among all turns of the session, counted from 1. */
  turnIndex: number;
  /** How many prompts the user has sent up to and including this turn. */
  promptIndex: number;
}
