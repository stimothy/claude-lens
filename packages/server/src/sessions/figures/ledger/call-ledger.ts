import { LedgerCall } from "./ledger-call";

/** The calls of one conversation of a session: the main one, that of an agent, or that of the unknown agent. */
export interface LedgerConversation {
  /** The key by which the history knows the agent. */
  agentKey: number;
  /** The ID of the agent, which is `null` for the main conversation. */
  agentId: string | null;
  /** Its calls in the order of time. */
  calls: readonly LedgerCall[];
}

/** The first and the last moment at which a session got an answer, in milliseconds since 1970. */
export interface LedgerSpan {
  /** When the first call was answered. */
  first: number;
  /** When the last call was answered. */
  last: number;
}

/**
 * The calls of a session, each with its price. It never changes, so it can be handed to several answers at the same time.
 *
 * It keeps the calls by conversation, so that the next ledger can take over those of which nothing was saved.
 */
export class CallLedger {
  /** The conversations in the order of their keys. The last digits of a sum depend on this order. */
  readonly conversations: readonly LedgerConversation[];

  /** Takes the conversations in the order of their keys. */
  constructor(conversations: readonly LedgerConversation[]) {
    this.conversations = conversations;
  }

  /** How many calls the session has made. */
  get callCount(): number {
    return this.conversations.reduce((total: number, { calls }: LedgerConversation): number => total + calls.length, 0);
  }

  /** When the session got its first and its last answer, or `null` when it got none. */
  get span(): LedgerSpan | null {
    let first: number = Infinity;
    let last: number = -Infinity;
    for (const { calls } of this.conversations) {
      first = Math.min(first, calls[0]?.time ?? first);
      last = Math.max(last, calls.at(-1)?.time ?? last);
    }

    return first > last ? null : { first, last };
  }

  /**
   * Puts the calls of all conversations into one order of time. Calls of the same time stand in the order of their
   * conversations.
   */
  inOrderOfTime(): LedgerCall[] {
    return this.conversations
      .flatMap(({ calls }: LedgerConversation): readonly LedgerCall[] => calls)
      .sort((one: LedgerCall, other: LedgerCall): number => one.time - other.time);
  }
}
