import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { aBackupOf } from "./backup/database-backup.test-helper";
import { migrate } from "./migrate";
import { MIGRATIONS } from "./migrations";

test("the second migration keeps what the tables of the first one hold", (): void => {
  const database = new DatabaseSync(join(temporaryFolder(), "history.db"));
  onTestFinished((): void => database.close());
  migrate(database, MIGRATIONS.slice(0, 1));
  database.exec(`
    INSERT INTO session VALUES (1, 'session-1', 'Bake a cake');
    INSERT INTO agent (id, session_id, last_active_at) VALUES (1, 1, 5000);
    INSERT INTO turn VALUES (1, 1, 1, 'prompt-1', 2000, 'human', 'typed', 'user');
    INSERT INTO api_call VALUES
      (1, 'message-1', 1, 1, NULL, 4000, 'claude-example-1', NULL, NULL, 1, 2, 3, 4, 5, NULL, NULL, NULL, NULL, NULL, '[]');
    INSERT INTO transcript_file VALUES ('41', '/made-up/session-1.jsonl', 900, 'hash-1', 0, 1, 1);
  `);
  const [session, call]: unknown[] = [firstOf(database, "session"), firstOf(database, "api_call")];

  migrate(database, MIGRATIONS.slice(0, 2), aBackupOf(database));

  expect(firstOf(database, "session")).toEqual(session);
  expect(firstOf(database, "api_call")).toEqual({ ...(call as object), skill: null });
  expect(firstOf(database, "agent")).toMatchObject({ last_active_at: 5000, agent_type: null, depth: null });
  expect(firstOf(database, "transcript_file")).toMatchObject({
    file_id: "41",
    running_turn_index: 1,
    running_turn_agent_id: null,
    agent_id: null,
    read_rows: 0,
  });
});

function firstOf(database: DatabaseSync, table: string): unknown {
  return database.prepare(`SELECT * FROM ${table}`).get();
}
