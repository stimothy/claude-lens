import { DatabaseSync } from "node:sqlite";

import { DatabaseBackup } from "./backup/database-backup";
import { DatabaseNewerThanCodeError } from "./database-newer-than-code-error";
import { versionOf } from "./database-version";
import { Migration } from "./migration";
import { MigrationError } from "./migration-error";
import { inWriteTransaction } from "./write-transaction";

/**
 * Runs the migrations that a database has not been through yet, all of them or none.
 *
 * Copies the database first when it has been through some already, because a migration that is wrong and yet succeeds
 * cannot be undone in any other way. The copy goes again when the migrations are undone. What a killed server has left of
 * earlier copies is put in order also when there is nothing to migrate. Without a `backup`, only a new database can be
 * migrated, and any other one is refused.
 *
 * Turns foreign keys off meanwhile and on afterwards. With them on, a step that replaces a table would silently delete
 * every row that refers to it.
 *
 * @throws `BackupError` if the copy cannot be made. No migration has run then.
 * @throws {@link DatabaseNewerThanCodeError} if the database has been through more migrations than there are.
 * @throws {@link MigrationError} if a migration fails, or leaves a row that refers to one that does not exist or a
 * reference that SQLite cannot check.
 */
export function migrate(database: DatabaseSync, migrations: readonly Migration[], backup?: DatabaseBackup): void {
  // SQLite ignores this setting inside a transaction.
  database.exec("PRAGMA foreign_keys = OFF");
  try {
    // Waits for a connection that writes. No other server does, because of the lock on the folder, but a program can.
    inWriteTransaction(database, (): void => runMissingMigrations(database, migrations, backup));
  } catch (error: unknown) {
    backup?.withdraw();

    throw error;
  } finally {
    database.exec("PRAGMA foreign_keys = ON");
  }
  backup?.keep();
}

/**
 * Reads how many migrations a database has been through.
 *
 * @throws {@link DatabaseNewerThanCodeError} if they are more than the given ones.
 */
export function knownVersionOf(database: DatabaseSync, migrations: readonly Migration[]): number {
  const version: number = versionOf(database);
  if (version > migrations.length) {
    throw new DatabaseNewerThanCodeError(version, migrations.length);
  }

  return version;
}

function runMissingMigrations(database: DatabaseSync, migrations: readonly Migration[], backup?: DatabaseBackup): void {
  // Read under the lock, because another connection may have changed the database while this one waited.
  const version: number = knownVersionOf(database, migrations);
  backup?.tidy(version);
  if (version === migrations.length) {
    return;
  }
  if (version > 0) {
    if (backup === undefined) {
      throw new Error("A database that is in use is migrated only when it can be copied before.");
    }
    // Still under the lock, so nothing can change the database between the copy and the migrations.
    backup.make(version);
  }
  runMigrationsAfter(version, database, migrations);
}

function runMigrationsAfter(version: number, database: DatabaseSync, migrations: readonly Migration[]): void {
  for (const [index, migration] of migrations.entries()) {
    if (index >= version) {
      run(database, migration, index + 1);
    }
  }
  if (hasBrokenReference(database)) {
    throw new MigrationError("The migrations left a row that refers to one that does not exist.");
  }
  database.exec(`PRAGMA user_version = ${migrations.length}`);
}

function run(database: DatabaseSync, migration: Migration, number: number): void {
  try {
    database.exec(migration.sql);
  } catch (error: unknown) {
    throw new MigrationError(`Migration ${number} (${migration.description}) failed.`, { cause: error });
  }
}

function hasBrokenReference(database: DatabaseSync): boolean {
  try {
    return database.prepare("PRAGMA foreign_key_check").get() !== undefined;
  } catch (error: unknown) {
    throw new MigrationError("The references between the tables cannot be checked after the migrations.", {
      cause: error,
    });
  }
}
