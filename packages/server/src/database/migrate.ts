import { DatabaseSync } from "node:sqlite";

import { DatabaseNewerThanCodeError } from "./database-newer-than-code-error";
import { Migration } from "./migration";
import { MigrationError } from "./migration-error";

/**
 * Runs the migrations that a database has not been through yet, all of them or none.
 *
 * Turns foreign keys off meanwhile and on afterwards. With them on, a step that replaces a table would silently delete
 * every row that refers to it.
 *
 * @throws {@link DatabaseNewerThanCodeError} if the database has been through more migrations than there are.
 * @throws {@link MigrationError} if a migration fails, or leaves a row that refers to one that does not exist or a
 * reference that SQLite cannot check.
 */
export function migrate(database: DatabaseSync, migrations: readonly Migration[]): void {
  // SQLite ignores this setting inside a transaction.
  database.exec("PRAGMA foreign_keys = OFF");
  try {
    migrateInOneTransaction(database, migrations);
  } finally {
    database.exec("PRAGMA foreign_keys = ON");
  }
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

function migrateInOneTransaction(database: DatabaseSync, migrations: readonly Migration[]): void {
  // Another server that starts at the same time waits here, and then finds the database up to date.
  database.exec("BEGIN IMMEDIATE");
  try {
    // Read under the lock, because another server may have migrated the database while this one waited.
    const version: number = knownVersionOf(database, migrations);
    if (version < migrations.length) {
      runMigrationsAfter(version, database, migrations);
    }
    database.exec("COMMIT");
  } catch (error: unknown) {
    // SQLite has already undone the transaction itself after some errors, such as a full disk.
    if (database.isTransaction) {
      database.exec("ROLLBACK");
    }

    throw error;
  }
}

function versionOf(database: DatabaseSync): number {
  const version: unknown = database.prepare("PRAGMA user_version").get()?.user_version;
  if (typeof version !== "number") {
    throw new TypeError("SQLite did not answer with the version of the database.");
  }

  return version;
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
