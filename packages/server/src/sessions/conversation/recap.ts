import { ConversationFact } from "./conversation-fact";

/** What Claude Code told a user who was away about the state of the session. */
export interface Recap extends ConversationFact {
  /** Identifies the recap, by the ID of its row. */
  rowUuid: string;
  /** The recap, or `null` when the reader holds it back, which also takes away a text that was saved before. */
  text: string | null;
}
