import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { BackupPlan, DatabaseBackup } from "./database-backup";

/** A plan with a folder of the running test, which is not there yet. What it hears of fails the test. */
export function aBackupPlan(changes: Partial<BackupPlan> = {}): BackupPlan {
  return {
    folder: join(temporaryFolder(), "backups"),
    time: new Date("2026-12-26T09:40:00Z"),
    onKept: (): void => undefined,
    report: (error: unknown): void => expect.unreachable(`The copy reported an error: ${String(error)}`),
    ...changes,
  };
}

/**
 * Gives a test what `migrate` needs to change a database that is in use, so that the migration runs as it does for a user.
 *
 * @throws if the database lies in memory, where it cannot be copied from.
 */
export function aBackupOf(database: DatabaseSync, changes: Partial<BackupPlan> = {}): DatabaseBackup {
  const file: string | null = database.location();
  if (file === null) {
    throw new Error("Only a database in a file can be copied by another connection.");
  }

  return new DatabaseBackup(file, aBackupPlan(changes));
}
