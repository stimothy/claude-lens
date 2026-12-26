import { ConversationFact } from "./conversation-fact";

/** What kind of message reached Claude: a prompt, the summary after a compaction, or one that came while it worked. */
export type MessageKind = "compactionSummary" | "prompt" | "queuedMessage";

/**
 * A message that reached Claude, whoever sent it, without its text.
 *
 * Every prompt is one, also a prompt that starts a turn and is saved with that turn as well.
 */
export interface Message extends ConversationFact {
  /** Identifies the message, by the ID of its row. */
  rowUuid: string;
  /** Tells the kinds of messages apart. */
  kind: MessageKind;
  /** Who sent the message, in Claude Code's own words, such as `human` or `peer`. */
  origin: string | null;
  /** How the message came in, in Claude Code's own words, such as `typed` or `queued`. */
  promptSource: string | null;
  /** What wrote the row, in Claude Code's own words, such as `harness` for a note of Claude Code itself. */
  rowSource: string | null;
  /** The position that the row itself gives, or `null` when the message only belongs to the turn that is running. */
  ownPosition: MessagePosition | null;
  /** The row that this one follows in the conversation, by its ID. It tells a rewind, after which two follow one. */
  followsRowUuid: string | null;
}

/** Where a message stands in its session, as Claude Code counts it. */
export interface MessagePosition {
  /** The number of the turn, which comes again after a rewind. The turn itself then has another one in the history. */
  turnIndex: number;
  /** How many prompts of the user the conversation has up to and including that turn, without those that were rewound. */
  promptIndex: number;
}
