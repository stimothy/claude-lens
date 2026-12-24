import { DatabaseSync } from "node:sqlite";
import { setTimeout as pause } from "node:timers/promises";

import { LockFileReadOnlyError } from "./lock-file-read-only-error";
import { ServerAlreadyRunningError } from "./server-already-running-error";
import { isLocked, isReadOnly } from "./sqlite-failure";

// Longer than a server that stops gives its open requests, so that a server can be started while another one stops.
const LONGEST_WAIT_IN_MILLISECONDS = 3000;
const PAUSE_IN_MILLISECONDS = 100;

/** How long a start waits for the lock, and how. */
export interface LockPatience {
  /** The time in milliseconds after which the server that holds the lock counts as one that goes on running. */
  longestWait: number;
  /** Waits between two tries. */
  pause: (milliseconds: number) => Promise<void>;
}

/**
 * Lets only one server at a time use a data folder, also when the two are of different versions or on different ports.
 *
 * The lock is one of SQLite on a file that stays empty. The operating system frees it when the process ends, however it
 * ends. **Nothing else may ever open the file**, not even to read or copy it: on macOS and Linux, a process loses all its
 * locks on a file when it closes the file anywhere. The file and the way it is locked never change, because servers of
 * all versions have to agree on them.
 */
export class ServerLock {
  // Also keeps the connection from being cleaned up as unused, which would free the lock.
  private readonly holder: DatabaseSync;

  private constructor(holder: DatabaseSync) {
    this.holder = holder;
  }

  /**
   * Takes the lock, and creates the file if it is missing. Waits for a while when another server holds it.
   *
   * @throws {@link ServerAlreadyRunningError} if the other server still holds it after that.
   * @throws {@link LockFileReadOnlyError} if the file cannot be written to. Any other error of SQLite is thrown as it is.
   */
  static async take(lockFile: string, patience: Partial<LockPatience> = {}): Promise<ServerLock> {
    const { longestWait, pause: wait }: LockPatience = {
      longestWait: LONGEST_WAIT_IN_MILLISECONDS,
      pause,
      ...patience,
    };
    const holder = new DatabaseSync(lockFile, { timeout: 0 });
    try {
      for (let waited = 0; !locks(holder, waited >= longestWait); waited += PAUSE_IN_MILLISECONDS) {
        await wait(PAUSE_IN_MILLISECONDS);
      }
    } catch (error: unknown) {
      holder.close();

      throw error;
    }

    return new ServerLock(holder);
  }

  /** Lets the next server have the data folder. */
  release(): void {
    this.holder.close();
  }
}

/**
 * Tries once to take the lock.
 *
 * @throws {@link ServerAlreadyRunningError} if another server holds it at the last try.
 * @throws {@link LockFileReadOnlyError} if the file cannot be written to.
 */
function locks(holder: DatabaseSync, isLastTry: boolean): boolean {
  try {
    // SQLite opens a file that it may not write to for reading only, and then begins without locking anything and without
    // an error. The write that follows fails there. It is never committed, so the file stays empty.
    holder.exec("BEGIN EXCLUSIVE; PRAGMA user_version = 1");

    return true;
  } catch (error: unknown) {
    if (isReadOnly(error)) {
      throw new LockFileReadOnlyError(error);
    }
    if (!isLocked(error)) {
      throw error;
    }
    if (isLastTry) {
      throw new ServerAlreadyRunningError(error);
    }

    return false;
  }
}
