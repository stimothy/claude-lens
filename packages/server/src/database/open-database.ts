import { DatabaseSync } from "node:sqlite";

import { migrate } from "./migrate";
import { MIGRATIONS } from "./migrations";

const LOCK_WAIT_IN_MILLISECONDS = 5000;

/**
 * Opens the database of the history and brings its tables up to date. Creates the file if it is missing, but not the
 * folder it lies in.
 *
 * @throws {@link DatabaseNewerThanCodeError} if a newer version of the tool has changed the database. The file is left
 * as it was.
 * @throws {@link MigrationError} if the tables cannot be brought up to date.
 */
export function openDatabase(databaseFile: string): DatabaseSync {
  const database = new DatabaseSync(databaseFile, { timeout: LOCK_WAIT_IN_MILLISECONDS });
  try {
    migrate(database, MIGRATIONS);
    // Lets another program read the history while the server writes. The setting changes the file and stays in it, so it
    // waits until the version is known to fit.
    database.exec("PRAGMA journal_mode = WAL");
  } catch (error: unknown) {
    database.close();

    throw error;
  }

  return database;
}
