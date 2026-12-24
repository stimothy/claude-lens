import { ConversationFact } from "./conversation-fact";

/** The end of a turn, which only the main conversation says. Its time is when the turn ended. */
export interface TurnEnd extends ConversationFact {
  /** Identifies the end, by the ID of its row. */
  rowUuid: string;
  /** How long the turn took. */
  durationInMilliseconds: number | null;
}
