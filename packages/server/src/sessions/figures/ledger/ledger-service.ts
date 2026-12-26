import { ModelCatalog } from "../../../pricing";
import { SessionChanges } from "../remembering/session-changes";
import { DatedFigures, SharedFigures } from "../remembering/shared-figures";
import { CallLedger, LedgerConversation } from "./call-ledger";
import { CallPosition, CallRepository, CallSlice, Conversation } from "./call-repository";
import { LedgerCall, ledgerCallOf } from "./ledger-call";

/** What the ledgers are made from. */
export interface LedgerSources {
  /** The port to the calls in the history. */
  calls: CallRepository;
  /** The prices. */
  catalog: ModelCatalog;
  /** Lets everything else that waits for the thread run in between. */
  giveWay: () => Promise<void>;
  /** Tells whether a ledger still holds, and which of its conversations. */
  changes: SessionChanges;
}

/** Makes the ledger of a session, and remembers those that were asked for last. */
export class LedgerService {
  private readonly sources: LedgerSources;
  private readonly ledgers: SharedFigures<CallLedger>;

  /** Takes what the ledgers are made from, and how many calls all remembered ledgers may hold together. */
  constructor(sources: LedgerSources, callsRemembered: number) {
    this.sources = sources;
    this.ledgers = new SharedFigures(this.make.bind(this), sources.changes, {
      capacity: callsRemembered,
      // A ledger without calls counts too, so that they do not pile up without end.
      sizeOf: ({ callCount }: CallLedger): number => Math.max(callCount, 1),
    });
  }

  /**
   * Gives the ledger of a session. When something was saved for the session since, only the conversations that it was
   * about are read again.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  of(sessionId: string, signal: AbortSignal): Promise<CallLedger> {
    return this.ledgers.of(sessionId, signal);
  }

  private async make(
    sessionId: string,
    signal: AbortSignal,
    last: DatedFigures<CallLedger> | undefined,
  ): Promise<CallLedger> {
    signal.throwIfAborted();
    const known: Map<number, LedgerConversation> = this.unchangedOf(sessionId, last);
    const conversations: Conversation[] = this.sources.calls.conversationsOf(sessionId);
    const unread: number[] = conversations
      .map(({ agentKey }: Conversation): number => agentKey)
      .filter((agentKey: number): boolean => !known.has(agentKey));
    const read: Map<number, LedgerCall[]> = await this.read(unread, signal);

    return new CallLedger(
      conversations.map(
        (conversation: Conversation): LedgerConversation =>
          known.get(conversation.agentKey) ?? { ...conversation, calls: read.get(conversation.agentKey) ?? [] },
      ),
    );
  }

  /** Finds the conversations of the last ledger of which nothing was saved since that was begun, by their keys. */
  private unchangedOf(sessionId: string, last: DatedFigures<CallLedger> | undefined): Map<number, LedgerConversation> {
    if (last === undefined) {
      return new Map();
    }
    const changed: Set<string | null> = this.sources.changes.conversationsSince(sessionId, last.changes);

    return new Map(
      last.figures.conversations
        .filter(({ agentId }: LedgerConversation): boolean => !changed.has(agentId))
        .map((conversation: LedgerConversation): [number, LedgerConversation] => [conversation.agentKey, conversation]),
    );
  }

  /** Reads and prices conversations in slices, so that a session with many calls does not hold up everything else. */
  private async read(agentKeys: number[], signal: AbortSignal): Promise<Map<number, LedgerCall[]>> {
    const calls = new Map<number, LedgerCall[]>();
    // The database gives each call a text of its own for its model, so all calls of a model share the first one.
    const models = new Map<string, string>();
    let position: CallPosition | null = null;
    do {
      signal.throwIfAborted();
      const { parts, next }: CallSlice = this.sources.calls.sliceOf(agentKeys, position);
      for (const part of parts) {
        const ofConversation: LedgerCall[] = calls.get(part.agentKey) ?? [];
        for (const call of part.calls) {
          const model: string = models.get(call.model) ?? call.model;
          models.set(model, model);
          ofConversation.push(ledgerCallOf(part.agentKey, { ...call, model }, this.sources.catalog));
        }
        calls.set(part.agentKey, ofConversation);
      }
      position = next;
      await this.sources.giveWay();
    } while (position !== null);

    return calls;
  }
}
