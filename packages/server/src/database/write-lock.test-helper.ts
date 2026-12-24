import { DatabaseSync } from "node:sqlite";
import { onTestFinished } from "vitest";

/**
 * Holds the write lock of a database as another program does, through a connection of its own, and has the given
 * connection report a lock at once instead of waiting for it. The function that it gives lets the lock go, which the end
 * of the test does too.
 *
 * @throws if the database lies in memory, where no other connection reaches it.
 */
export function lockElsewhere(database: DatabaseSync): () => void {
  const file: string | null = database.location();
  if (file === null) {
    throw new Error("Only a database in a file can be locked by another connection.");
  }
  database.exec("PRAGMA busy_timeout = 0");
  const other = new DatabaseSync(file);
  other.exec("BEGIN IMMEDIATE");
  const letGo = (): void => {
    if (other.isOpen) {
      other.close();
    }
  };
  onTestFinished(letGo);

  return letGo;
}
