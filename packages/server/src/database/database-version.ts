import { DatabaseSync } from "node:sqlite";

/**
 * Reads how many migrations a database has been through, which SQLite keeps as its `user_version`.
 *
 * @throws An error of SQLite if the file is damaged or is no database.
 */
export function versionOf(database: DatabaseSync): number {
  const version: unknown = database.prepare("PRAGMA user_version").get()?.user_version;
  if (typeof version !== "number") {
    throw new TypeError("SQLite did not answer with the version of the database.");
  }

  return version;
}
