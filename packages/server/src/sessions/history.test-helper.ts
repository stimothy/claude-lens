import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { onTestFinished } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { openDatabase } from "../database";
import { DatabaseSessionRepository } from "./database-session-repository";

const TABLES = [
  "session",
  "agent",
  "turn",
  "message",
  "turn_end",
  "compaction",
  "recap",
  "api_call",
  "tool_call",
  "api_request",
  "api_error",
  "session_worktree",
  "session_title",
  "session_origin",
  "cost_total",
  "model_cost",
  "transcript_file",
  "reading_problem",
] as const;

/** A row as the database gives it. */
export type Row = Record<string, SQLOutputValue>;

/** The tables of the history. */
export type Table = (typeof TABLES)[number];

/** An empty history of a test's own. */
export interface Store {
  /** The connection, to look at what was saved. */
  database: DatabaseSync;
  /** What saves to it. */
  repository: DatabaseSessionRepository;
}

/** Creates an empty history, which is removed when the test ends. */
export function emptyStore(): Store {
  const database: DatabaseSync = openDatabase(join(temporaryFolder(), "history.db"));
  onTestFinished((): void => database.close());

  return { database, repository: new DatabaseSessionRepository(database) };
}

/** Reads every table. */
export function contentsOf(database: DatabaseSync): Record<string, Row[]> {
  return Object.fromEntries(TABLES.map((table: Table): [Table, Row[]] => [table, rowsOf(database, table)]));
}

/** Reads one table, in the order of its first two columns. */
export function rowsOf(database: DatabaseSync, table: Table): Row[] {
  return database
    .prepare(`SELECT * FROM ${table} ORDER BY 1, 2`)
    .all()
    .map((row: Row): Row => ({ ...row }));
}

/** Reads a table with the ID of the agent that owns each row in place of its key: `null` is the main conversation. */
export function ownedRowsOf(database: DatabaseSync, table: Table): Row[] {
  const agents = new Map<SQLOutputValue | undefined, SQLOutputValue | undefined>(
    rowsOf(database, "agent").map((agent: Row): [SQLOutputValue | undefined, SQLOutputValue | undefined] => [
      agent.id,
      agent.claude_agent_id,
    ]),
  );

  return rowsOf(database, table).map(({ agent_id: agentKey, ...row }: Row): Row => ({
    ...row,
    owner: agents.get(agentKey) ?? null,
  }));
}
