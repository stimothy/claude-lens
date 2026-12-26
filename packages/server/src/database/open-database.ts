import { DatabaseSync } from "node:sqlite";

import { DatabaseNewerThanCodeError } from "./database-newer-than-code-error";
import { knownVersionOf, migrate } from "./migrate";
import { MIGRATIONS } from "./migrations";
import { isLocked } from "./sqlite-failure";

/**
 * How long a step of the opening waits for the lock of another program. Nothing else waits for the server meanwhile, and the
 * other program may be about to end. Whoever asks a server that starts has to wait longer.
 */
export const OPENING_LOCK_WAIT_IN_MILLISECONDS = 5000;

// Afterwards, everything in the process stands still while a write waits for the lock.
const LATER_LOCK_WAIT_IN_MILLISECONDS = 250;
// How many pages the log takes before SQLite moves them into the database file. The usual 1000 make that step longer.
const PAGES_IN_THE_LOG = 200;

/**
 * Opens the database of the history and brings its tables up to date. Creates the file if it is missing, but not the
 * folder it lies in. The opening waits for the lock of another program for up to five seconds, and each statement after it
 * for as many milliseconds as `lockWait` says.
 *
 * @throws {@link DatabaseNewerThanCodeError} if a newer version of the tool has changed the database. The database file
 * and its log then stay as they were, but SQLite may create or rewrite the `-shm` file beside them and leave an empty
 * `-wal` file. There are two exceptions. If another connection changes the version only during this call, or a lock hides
 * it at first, SQLite may also move the log into the database file. If a write was cut off before write-ahead
 * logging was on, SQLite first undoes that write, so the database is as it was before it.
 * @throws {@link MigrationError} if the tables cannot be brought up to date.
 */
export function openDatabase(databaseFile: string, lockWait: number = LATER_LOCK_WAIT_IN_MILLISECONDS): DatabaseSync {
  refuseNewerDatabase(databaseFile);

  const database = new DatabaseSync(databaseFile, { timeout: OPENING_LOCK_WAIT_IN_MILLISECONDS });
  try {
    // Overwrites what is removed, such as a text that was replaced, instead of leaving it in the file. It stands before
    // the migrations, which can remove something too. It holds for this connection and changes nothing in the file.
    database.exec("PRAGMA secure_delete = ON");
    migrate(database, MIGRATIONS);
    // Lets another program read the history while the server writes. The setting changes the file and stays in it, so it
    // waits until the version is known to fit.
    turnOnWriteAheadLogging(database);
    database.exec(`PRAGMA wal_autocheckpoint = ${PAGES_IN_THE_LOG}; PRAGMA busy_timeout = ${lockWait}`);
  } catch (error: unknown) {
    database.close();

    throw error;
  }

  return database;
}

/**
 * Looks at the version through a connection that cannot write. Closing one that can would finish the writes that a killed
 * server left in the log, and so change the files of a database that is refused.
 *
 * @throws {@link DatabaseNewerThanCodeError} if a newer version of the tool has changed the database.
 */
function refuseNewerDatabase(databaseFile: string): void {
  try {
    const database = new DatabaseSync(databaseFile, { readOnly: true, timeout: OPENING_LOCK_WAIT_IN_MILLISECONDS });
    try {
      knownVersionOf(database, MIGRATIONS);
    } finally {
      database.close();
    }
  } catch (error: unknown) {
    // Any other failure is for the normal opening to decide, which reads the version again. It creates a missing file and
    // recovers one with a write that was cut off, and this connection can do neither.
    if (error instanceof DatabaseNewerThanCodeError) {
      throw error;
    }
  }
}

/**
 * Unlike every other statement, the switch does not wait while another connection writes to the database. This waits for
 * the lock in its place, and then tries again.
 */
function turnOnWriteAheadLogging(database: DatabaseSync): void {
  const giveUpAt: number = performance.now() + OPENING_LOCK_WAIT_IN_MILLISECONDS;
  while (!switchesToWriteAheadLogging(database, giveUpAt)) {
    waitForLocksUntil(giveUpAt, database);
    // Waits for those who read as well, because the switch needs the database for itself.
    database.exec("BEGIN EXCLUSIVE; COMMIT");
  }
}

function switchesToWriteAheadLogging(database: DatabaseSync, giveUpAt: number): boolean {
  waitForLocksUntil(giveUpAt, database);
  try {
    database.exec("PRAGMA journal_mode = WAL");

    return true;
  } catch (error: unknown) {
    if (!isLocked(error) || performance.now() >= giveUpAt) {
      throw error;
    }

    return false;
  }
}

function waitForLocksUntil(giveUpAt: number, database: DatabaseSync): void {
  const timeLeft: number = Math.max(0, Math.ceil(giveUpAt - performance.now()));
  database.exec(`PRAGMA busy_timeout = ${timeLeft}`);
}
