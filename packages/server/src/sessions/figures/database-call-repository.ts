import { DatabaseSync, StatementSync } from "node:sqlite";
import { z } from "zod";

import { reachHistory } from "../history-access";
import { CallPosition, CallRepository, CallSlice, CallSpan } from "./call-repository";
import { RecordedCall } from "./recorded-call";
import { RECORDED_CALL_ROW, RecordedCallRow } from "./recorded-call-row";
import { FIND_AGENTS, FIND_CALLS, FIND_SPAN } from "./slice-statements";

// Few enough that a slice holds the thread for only a few dozen milliseconds.
const CALLS_IN_A_SLICE = 2000;

const KEY_ROW: z.ZodType<{ id: number }> = z.object({ id: z.int() });
const TIME: z.ZodType<Date | null> = z
  .int()
  .nullable()
  .transform((time: number | null): Date | null => (time === null ? null : new Date(time)));
const SPAN_ROW: z.ZodType<{ first: Date | null; last: Date | null }> = z.object({ first: TIME, last: TIME });

/** Finds calls in the SQLite database. */
export class DatabaseCallRepository implements CallRepository {
  private readonly findAgents: StatementSync;
  private readonly findCalls: StatementSync;
  private readonly findSpan: StatementSync;
  private readonly callsInASlice: number;

  /** Takes a connection to a database whose tables are up to date. A test can ask for shorter slices. */
  constructor(database: DatabaseSync, callsInASlice: number = CALLS_IN_A_SLICE) {
    this.findAgents = database.prepare(FIND_AGENTS);
    this.findCalls = database.prepare(FIND_CALLS);
    this.findSpan = database.prepare(FIND_SPAN);
    this.callsInASlice = callsInASlice;
  }

  /** @inheritDoc */
  sliceOf(sessionId: string, after: CallPosition | null, until: Date | null): CallSlice {
    return reachHistory((): CallSlice => this.findSlice(sessionId, after, until));
  }

  /** @inheritDoc */
  spanOf(sessionId: string): CallSpan | null {
    return reachHistory((): CallSpan | null => {
      const { first, last }: z.infer<typeof SPAN_ROW> = SPAN_ROW.parse(this.findSpan.get({ sessionId }));

      return first === null || last === null ? null : { first, last };
    });
  }

  private findSlice(sessionId: string, after: CallPosition | null, until: Date | null): CallSlice {
    const calls: RecordedCall[] = [];
    for (const agentKey of this.agentsOf(sessionId, after?.agentKey ?? 0)) {
      const start: CallPosition | null = after?.agentKey === agentKey ? after : null;
      const rows: RecordedCallRow[] = this.callsOf(agentKey, start, until, this.callsInASlice - calls.length);
      calls.push(...rows.map(({ call }: RecordedCallRow): RecordedCall => call));
      const last: RecordedCallRow | undefined = rows.at(-1);
      if (last !== undefined && calls.length === this.callsInASlice) {
        return { calls, next: { agentKey, time: last.call.time.getTime(), callKey: last.callKey } };
      }
    }

    return { calls, next: null };
  }

  private agentsOf(sessionId: string, firstAgentKey: number): number[] {
    return KEY_ROW.array()
      .parse(this.findAgents.all({ sessionId, firstAgentKey }))
      .map(({ id }: { id: number }): number => id);
  }

  private callsOf(agentKey: number, after: CallPosition | null, until: Date | null, limit: number): RecordedCallRow[] {
    return RECORDED_CALL_ROW.array().parse(
      this.findCalls.all({
        agentKey,
        time: after?.time ?? -Infinity,
        callKey: after?.callKey ?? 0,
        until: until?.getTime() ?? Infinity,
        limit,
      }),
    );
  }
}
