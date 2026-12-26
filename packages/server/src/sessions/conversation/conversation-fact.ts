import { FactOwner } from "../fact-owner";

/** Something that happened in the conversation of an agent, as the history keeps it. */
export interface ConversationFact {
  /** The conversation that it belongs to. */
  owner: FactOwner;
  /**
   * The turn that was running at its place in the file, or `null` before the first one.
   *
   * It counts only when the owner of the fact started that turn. A copied row has none, and neither has a row whose agent
   * is in doubt. `null` takes no turn away that is known already.
   */
  turn: RunningTurn | null;
  /** When it happened. */
  time: Date;
}

/** The turn that is running at a place in a file. */
export interface RunningTurn {
  /** The conversation whose prompt started the turn. */
  owner: FactOwner;
  /** The number of the turn in that conversation. */
  turnIndex: number;
}
