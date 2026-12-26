import { FactOwner } from "../fact-owner";

/** The work that follows one prompt, whoever sent it, until Claude is done with it. */
export interface Turn {
  /** The conversation that the turn belongs to. A prompt whose owner is unknown starts none, so it is not saved here. */
  owner: FactOwner;
  /**
   * The number of the turn, which says only in which order the turns of the conversation came. In the main conversation it
   * is Claude Code's own as long as there was no rewind.
   */
  turnIndex: number;
  /**
   * The number that Claude Code gave the turn, or `null` when the turn was not counted from it. It is not kept with the
   * turn, because the message of the prompt has it. It only tells a turn of this counting from one of an earlier reading.
   */
  ownIndex: number | null;
  /**
   * How many prompts of the user the conversation has up to and including this turn, without those that were rewound. Only
   * the main conversation says it.
   */
  promptIndex: number | null;
  /** Identifies the prompt that started the turn, by the ID of its row. */
  promptRowUuid: string;
  /** When that prompt was sent. */
  time: Date;
  /** Who sent the prompt, in Claude Code's own words, such as `human` or `peer`. */
  origin: string | null;
  /** How the prompt came in, in Claude Code's own words, such as `typed` or `queued`. */
  promptSource: string | null;
  /** What wrote the row, in Claude Code's own words, such as `harness` for a note of Claude Code itself. */
  rowSource: string | null;
  /** The text of the prompt. Only that of the prompt that starts the first turn of a session is kept. */
  initialText: string | null;
}
