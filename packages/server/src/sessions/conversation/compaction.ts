import { ConversationFact } from "./conversation-fact";

/** A point where Claude Code replaced the conversation so far with a summary of it. */
export interface Compaction extends ConversationFact {
  /** Identifies the compaction, by the ID of its row. */
  rowUuid: string;
  /** What set it off, in Claude Code's own words, such as `auto` or `manual`. */
  trigger: string | null;
  /** How many tokens the conversation had before. */
  tokensBefore: number | null;
  /** How many tokens it had after, without the system prompt and the tools. */
  tokensAfter: number | null;
  /** How many tokens this compaction and all earlier ones of the same conversation dropped together. */
  droppedTokensSoFar: number | null;
  /** How long the compaction took. */
  durationInMilliseconds: number | null;
  /** Whether the summary had been written ahead of time. */
  wasPrepared: boolean | null;
}
