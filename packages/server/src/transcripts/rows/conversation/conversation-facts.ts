/** A message that Claude was sent as a prompt, by the user, by another agent or by Claude Code itself. */
export interface PromptFact {
  /** Marks a prompt. */
  kind: "prompt";
  /**
   * The position that the row gives the prompt, or `null` when it gives none. Several prompts can have the same one, and
   * one row cannot tell which of them started the turn.
   */
  turnPosition: TurnPosition | null;
  /** Whether the row holds the summary that follows a compaction, which starts no turn. */
  isCompactionSummary: boolean;
  /**
   * Who sent the prompt, in Claude Code's own words, such as `human`, `peer` or `task-notification`. Like the two sources
   * below, it is `<withheld>` when it does not look like a name.
   */
  origin: string | null;
  /** How the prompt came in, in Claude Code's own words, such as `typed` or `queued`. */
  promptSource: string | null;
  /** What wrote the row, in Claude Code's own words, such as `harness` for a note of Claude Code itself. */
  rowSource: string | null;
  /**
   * The text of a prompt of the main conversation that has the number 1, and `null` for every other prompt.
   *
   * It is also `null` when the row leaves it open whether it belongs to an agent. One row cannot tell whether it is the
   * first of its turn, so several rows can carry a text. Whoever puts the rows together has to keep only the text of the
   * prompt that started turn 1.
   */
  initialText: string | null;
}

/** Where a turn stands in its session, as Claude Code counts it. */
export interface TurnPosition {
  /** How deep the turn stands in the conversation, counted from 1. After a rewind the same numbers come again. */
  turnIndex: number;
  /** How many prompts of the user the conversation has up to and including this turn, without those that were rewound. */
  promptIndex: number;
}

/**
 * A message that arrived while Claude was working, from the user, from another agent or from Claude Code itself.
 *
 * It is no prompt, because it arrives inside a turn that is already running. The time in the context of its row is when it
 * arrived, except for a message from the parent of an agent, whose row does not say that.
 */
export interface QueuedMessageFact {
  /** Marks a message that arrived while Claude was working. */
  kind: "queuedMessage";
  /**
   * Who sent the message, in Claude Code's own words, such as `human`, or `coordinator` for the parent of an agent. It is
   * `<withheld>` when it does not look like a name.
   */
  origin: string | null;
}

/** The end of a turn of the main conversation. The transcript of an agent has none. */
export interface TurnEndFact {
  /** Marks the end of a turn. */
  kind: "turnEnd";
  /** When the turn ended. */
  time: Date;
  /** How long the turn took. */
  durationInMilliseconds: number | null;
}

/** A point where Claude Code replaced the conversation so far with a summary of it. */
export interface CompactionFact {
  /** Marks a compaction. */
  kind: "compaction";
  /** What set it off, such as `auto` or `manual`, or `<withheld>` when it does not look like a name. */
  trigger: string | null;
  /** How many tokens the conversation had before. */
  tokensBefore: number | null;
  /** How many tokens it had after, without the system prompt and the tools. */
  tokensAfter: number | null;
  /** How many tokens this compaction and all earlier ones of the same conversation dropped together. */
  droppedTokensSoFar: number | null;
  /** How long the compaction took. */
  durationInMilliseconds: number | null;
  /** Whether the summary had been written ahead of time, or `null` when the row does not say. */
  wasPrepared: boolean | null;
  /** The `uuid` of the last row before the compaction. The context of the row names none, as if a conversation began. */
  followsUuid: string | null;
}

/** What Claude Code told a user who was away about the state of the session. */
export interface RecapFact {
  /** Marks a recap. */
  kind: "recap";
  /** The recap as Claude Code wrote it, which can end with a hint about its settings. */
  text: string;
}
