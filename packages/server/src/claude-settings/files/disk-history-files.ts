import { stat } from "node:fs/promises";

import { HistoryFiles } from "./history-files";
import { isMissing } from "./is-missing";
import { HistorySize } from "@claude-lens/contract";

// What SQLite adds to the name of a database for the name of its log.
const LOG_ENDING = "-wal";

/** The files of the history as they lie on the disk. */
export class DiskHistoryFiles implements HistoryFiles {
  private readonly databaseFile: string;

  /** Takes the path of the database. The log lies beside it. */
  constructor(databaseFile: string) {
    this.databaseFile = databaseFile;
  }

  /** Asks the file system, which knows the sizes without a look into the files. */
  async size(): Promise<HistorySize> {
    const [databaseInBytes, logInBytes]: (number | null)[] = await Promise.all([
      sizeOf(this.databaseFile, { withoutFile: null }),
      // SQLite removes the log when nobody uses the database.
      sizeOf(`${this.databaseFile}${LOG_ENDING}`, { withoutFile: 0 }),
    ]);

    return { databaseInBytes: databaseInBytes ?? null, logInBytes: logInBytes ?? null };
  }
}

async function sizeOf(path: string, { withoutFile }: { withoutFile: number | null }): Promise<number | null> {
  try {
    return (await stat(path)).size;
  } catch (error: unknown) {
    return isMissing(error) ? withoutFile : null;
  }
}
