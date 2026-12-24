import { DatabaseSync, SQLInputValue, StatementSync } from "node:sqlite";
import { z } from "zod";

import { RecordedCall } from "../figures/recorded-call";
import { RECORDED_CALL_ROW } from "../figures/recorded-call-row";
import { reachHistory } from "../history-access";
import { ListPosition } from "./list-position";
import { OverviewRepository, SessionExtent, SessionFacts } from "./overview-repository";
import {
  COUNT_AGENTS,
  COUNT_PROBLEM_ROWS,
  FIND_LAST_MAIN_CALL,
  FIND_SESSION_FACTS,
  FIND_SESSION_KEY,
  LIST_SESSION_KEYS,
} from "./overview-statements";

// No session has a time as early as this one, and none is as late as the start of the list.
const NO_TIME: number = -Infinity;
const START_OF_LIST: ListPosition = { time: Infinity, sessionKey: 0 };

const KEY_ROW: z.ZodType<{ id: number }> = z.object({ id: z.int() });
const COUNT_ROW: z.ZodType<{ count: number }> = z.object({ count: z.int() });
const TEXT: z.ZodType<string | null> = z.string().nullable();
const TIME: z.ZodType<Date | null> = z
  .int()
  .nullable()
  .transform((time: number | null): Date | null => (time === null ? null : new Date(time)));

const FACTS_ROW: z.ZodType<SessionFacts> = z.object({
  sessionKey: z.int(),
  sessionId: z.string(),
  customTitle: TEXT,
  generatedTitle: TEXT,
  folderBeforeWorktree: TEXT,
  startFolder: TEXT,
  startedAt: TIME,
  lastActiveAt: TIME,
});

/** Finds sessions in the SQLite database. */
export class DatabaseOverviewRepository implements OverviewRepository {
  private readonly listKeys: StatementSync;
  private readonly findKey: StatementSync;
  private readonly findFacts: StatementSync;
  private readonly countAgents: StatementSync;
  private readonly findLastMainCall: StatementSync;
  private readonly countProblemRows: StatementSync;

  /** Takes a connection to a database whose tables are up to date. */
  constructor(database: DatabaseSync) {
    this.listKeys = database.prepare(LIST_SESSION_KEYS);
    this.findKey = database.prepare(FIND_SESSION_KEY);
    this.findFacts = database.prepare(FIND_SESSION_FACTS);
    this.countAgents = database.prepare(COUNT_AGENTS);
    this.findLastMainCall = database.prepare(FIND_LAST_MAIN_CALL);
    this.countProblemRows = database.prepare(COUNT_PROBLEM_ROWS);
  }

  /** @inheritDoc */
  listAfter(position: ListPosition | null, limit: number): SessionFacts[] {
    const { time, sessionKey }: ListPosition = position ?? START_OF_LIST;
    const values: Record<string, SQLInputValue> = { noTime: NO_TIME, time: time ?? NO_TIME, sessionKey, limit };

    return reachHistory((): SessionFacts[] =>
      KEY_ROW.array()
        .parse(this.listKeys.all(values))
        .map(({ id }: { id: number }): SessionFacts => this.factsOf(id)),
    );
  }

  /** @inheritDoc */
  find(sessionId: string): SessionFacts | null {
    return reachHistory((): SessionFacts | null => {
      const row: unknown = this.findKey.get({ sessionId });

      return row === undefined ? null : this.factsOf(KEY_ROW.parse(row).id);
    });
  }

  /** @inheritDoc */
  extentOf(sessionKey: number): SessionExtent {
    return reachHistory((): SessionExtent => ({
      agents: COUNT_ROW.parse(this.countAgents.get({ sessionKey })).count,
      lastMainCall: this.lastMainCallOf(sessionKey),
      rowsNotUnderstood: COUNT_ROW.parse(this.countProblemRows.get({ sessionKey })).count,
    }));
  }

  private factsOf(sessionKey: number): SessionFacts {
    return FACTS_ROW.parse(this.findFacts.get({ sessionKey }));
  }

  private lastMainCallOf(sessionKey: number): RecordedCall | null {
    const row: unknown = this.findLastMainCall.get({ sessionKey });

    return row === undefined ? null : RECORDED_CALL_ROW.parse(row).call;
  }
}
