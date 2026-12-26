import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { onTestFinished } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { openDatabase } from "../database";
import { DatabaseSessionRepository } from "./database-session-repository";
import { HistoryRefusalError } from "./history-refusal-error";
import { STARTED_AGENTS } from "./session/agent-statements";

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

// The parent of an agent, as docs/design/0009-session-store.md describes how to find it.
const FIND_PARENT = `
  SELECT owner.claude_agent_id AS parent
  FROM ${STARTED_AGENTS} AS started
  JOIN session ON session.id = started.session_id
  JOIN tool_call ON tool_call.name = 'Agent' AND (
    tool_call.tool_use_id = started.started_by_tool_use_id
    OR (started.started_by_tool_use_id IS NULL AND tool_call.started_claude_agent_id = started.claude_agent_id)
  )
  JOIN agent AS owner ON owner.id = tool_call.agent_id AND owner.session_id = started.session_id
  WHERE session.claude_session_id = $sessionId AND started.claude_agent_id = $agentId
  ORDER BY tool_call.answered_at
  LIMIT 1
`;

type Value = SQLOutputValue | undefined;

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
  const store: Store = storeIn(temporaryFolder());
  onTestFinished((): void => store.database.close());

  return store;
}

/** Creates an empty history in a folder. Whoever calls this closes the connection and removes the folder. */
export function storeIn(folder: string): Store {
  const database: DatabaseSync = openDatabase(join(folder, "history.db"));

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

/** Finds the parent of an agent. No row or an unknown agent means that it is not known, and `null` the main conversation. */
export function parentOf(database: DatabaseSync, sessionId: string, agentId: string): Row | undefined {
  const row: Row | undefined = database.prepare(FIND_PARENT).get({ sessionId, agentId });

  return row === undefined ? undefined : { ...row };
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

/** Reads every table with the IDs of Claude Code in place of the keys, which depend on what was saved first. */
export function namedContentsOf({ database }: Store): Record<string, string[]> {
  const tables: Record<string, Row[]> = contentsOf(database);
  const sessions: Map<Value, Value> = namesOf(tables.session, "claude_session_id");
  const agents: Map<Value, Value> = new Map(
    tables.agent?.map(({ id, session_id: sessionKey, claude_agent_id: agentId }: Row): [Value, Value] => [
      id,
      JSON.stringify([sessions.get(sessionKey), agentId]),
    ]),
  );
  const names: Record<string, Map<Value, Value>> = {
    session_id: sessions,
    agent_id: agents,
    running_turn_agent_id: agents,
    api_call_id: namesOf(tables.api_call, "message_id"),
  };

  return Object.fromEntries(
    Object.entries(tables).map(([table, rows]: [string, Row[]]): [string, string[]] => [
      table,
      rows.map((row: Row): string => withNames(row, names)).sort(),
    ]),
  );
}

/**
 * Runs work that the tables refuse and gives SQLite's own message about it, which the refusal holds only as its cause.
 *
 * @throws if the work is not refused.
 */
export function refusalOf(work: () => void): string {
  try {
    work();
  } catch (error: unknown) {
    if (error instanceof HistoryRefusalError && error.cause instanceof Error) {
      return error.cause.message;
    }

    throw error;
  }

  throw new Error("The work was expected to be refused.");
}

function namesOf(rows: Row[] | undefined, column: string): Map<Value, Value> {
  return new Map(rows?.map((row: Row): [Value, Value] => [row.id, row[column]]));
}

function withNames(row: Row, names: Record<string, Map<Value, Value>>): string {
  return JSON.stringify(
    Object.entries({ ...row, id: null }).map(([column, value]: [string, SQLOutputValue]): [string, Value] => [
      column,
      value === null ? null : (names[column]?.get(value) ?? value),
    ]),
  );
}
