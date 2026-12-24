import { DatabaseSync } from "node:sqlite";

/**
 * Runs work that writes to the database in one transaction, so that all of it is kept or none.
 *
 * Takes the write lock before the work begins and waits for it. With a plain `BEGIN`, SQLite reports that the database is
 * locked without waiting when the work first reads and another connection writes meanwhile. The work ends before this
 * function returns, so it cannot be asynchronous, and it cannot begin such a transaction itself.
 *
 * @throws Whatever the work or SQLite throws, once everything that was written is undone.
 */
export function inWriteTransaction(database: DatabaseSync, work: () => void): void {
  // Stands outside the try, so that a call inside another transaction does not undo that one.
  database.exec("BEGIN IMMEDIATE");
  try {
    work();
    database.exec("COMMIT");
  } catch (error: unknown) {
    // SQLite has already undone the transaction itself after some errors, such as a full disk.
    if (database.isTransaction) {
      database.exec("ROLLBACK");
    }

    throw error;
  }
}
