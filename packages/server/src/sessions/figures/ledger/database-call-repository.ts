import { DatabaseSync, StatementSync } from "node:sqlite";
import { z } from "zod";

import { reachHistory } from "../../history-access";
import { CallPosition, CallRepository, CallSlice, Conversation, ConversationPart } from "./call-repository";
import { RecordedCall } from "./recorded-call";
import { RECORDED_CALL_ROW, RecordedCallRow } from "./recorded-call-row";
import { FIND_CALLS, FIND_CONVERSATIONS } from "./slice-statements";

// Few enough that a slice holds the thread for only a few dozen milliseconds.
const CALLS_IN_A_SLICE = 2000;

const CONVERSATION_ROW: z.ZodType<Conversation> = z.object({ agentKey: z.int(), agentId: z.string().nullable() });

/** Finds calls in the SQLite database. */
export class DatabaseCallRepository implements CallRepository {
  private readonly findConversations: StatementSync;
  private readonly findCalls: StatementSync;
  private readonly callsInASlice: number;

  /** Takes a connection to a database whose tables are up to date. A test can ask for shorter slices. */
  constructor(database: DatabaseSync, callsInASlice: number = CALLS_IN_A_SLICE) {
    this.findConversations = database.prepare(FIND_CONVERSATIONS);
    this.findCalls = database.prepare(FIND_CALLS);
    this.callsInASlice = callsInASlice;
  }

  /** @inheritDoc */
  conversationsOf(sessionId: string): Conversation[] {
    return reachHistory((): Conversation[] =>
      CONVERSATION_ROW.array().parse(this.findConversations.all({ sessionId })),
    );
  }

  /** @inheritDoc */
  sliceOf(agentKeys: readonly number[], after: CallPosition | null): CallSlice {
    return reachHistory((): CallSlice => this.findSlice(agentKeys, after));
  }

  private findSlice(agentKeys: readonly number[], after: CallPosition | null): CallSlice {
    const parts: ConversationPart[] = [];
    let room: number = this.callsInASlice;
    for (const agentKey of agentKeys.slice(after === null ? 0 : agentKeys.indexOf(after.agentKey))) {
      const start: CallPosition | null = after?.agentKey === agentKey ? after : null;
      const rows: RecordedCallRow[] = this.callsOf(agentKey, start, room);
      const last: RecordedCallRow | undefined = rows.at(-1);
      if (last === undefined) {
        continue;
      }
      parts.push({ agentKey, calls: rows.map(({ call }: RecordedCallRow): RecordedCall => call) });
      room -= rows.length;
      if (room === 0) {
        return { parts, next: { agentKey, time: last.call.time.getTime(), callKey: last.callKey } };
      }
    }

    return { parts, next: null };
  }

  private callsOf(agentKey: number, after: CallPosition | null, limit: number): RecordedCallRow[] {
    return RECORDED_CALL_ROW.array().parse(
      this.findCalls.all({ agentKey, time: after?.time ?? -Infinity, callKey: after?.callKey ?? 0, limit }),
    );
  }
}
