import { HistoryRefusalError } from "./history-refusal-error";
import { HistoryUnavailableError } from "./history-unavailable-error";

// SQLite's own numbers of the failures that lie in what is to be saved: a value that is too big, one that breaks a
// constraint and one of the wrong type. Every other one lies in the database.
const REFUSALS_OF_CONTENT: ReadonlySet<number> = new Set([18, 19, 20]);

interface SqliteError extends Error {
  /** The number of the failure. Its lowest byte is the kind, and the rest says more about it. */
  errcode: number;
  /** What SQLite calls the failure. Unlike the message, it is a fixed text and quotes nothing. */
  errstr: string;
}

/**
 * Runs work that reads or writes the history, and tells a failure of the database from a refusal of what is to be saved.
 *
 * @throws {@link HistoryUnavailableError} if the database cannot be used, such as when it is locked, full or closed.
 * @throws {@link HistoryRefusalError} if the database refuses what is to be saved, such as for a broken constraint.
 * @throws Whatever else the work throws.
 */
export function reachHistory<T>(work: () => T): T {
  try {
    return work();
  } catch (error: unknown) {
    if (isSqliteError(error)) {
      const FailureError: typeof HistoryRefusalError | typeof HistoryUnavailableError = REFUSALS_OF_CONTENT.has(
        error.errcode & 0xff,
      )
        ? HistoryRefusalError
        : HistoryUnavailableError;

      throw new FailureError(error.errstr, String(error.errcode), { cause: error });
    }
    if (isAboutClosedDatabase(error)) {
      throw new HistoryUnavailableError("the database is closed", error.code, { cause: error });
    }

    throw error;
  }
}

function isAboutClosedDatabase(error: unknown): error is Error & { code: string } {
  return error instanceof Error && "code" in error && error.code === "ERR_INVALID_STATE";
}

function isSqliteError(error: unknown): error is SqliteError {
  return (
    error instanceof Error &&
    "errcode" in error &&
    typeof error.errcode === "number" &&
    "errstr" in error &&
    typeof error.errstr === "string"
  );
}
