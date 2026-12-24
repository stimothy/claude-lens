import { FactOwner } from "../fact-owner";

/** The work that follows one prompt, whoever sent it, until Claude is done with it. */
export interface Turn {
  /** The conversation that the turn belongs to. A prompt whose owner is unknown starts none, so it is not saved here. */
  owner: FactOwner;
  /** The number of the turn: Claude Code's own in the main conversation, and a running one in every other agent. */
  turnIndex: number;
  /** How many prompts the user had sent up to and including this turn, which only the main conversation says. */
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
