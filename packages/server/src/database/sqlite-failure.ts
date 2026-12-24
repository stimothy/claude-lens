const SQLITE_BUSY = 5;
const SQLITE_READONLY = 8;

/** Tells whether SQLite failed only because another connection holds a lock, so that a later try can succeed. */
export function isLocked(error: unknown): boolean {
  return kindOf(error) === SQLITE_BUSY;
}

/** Tells whether SQLite failed because it can only read the file. */
export function isReadOnly(error: unknown): boolean {
  return kindOf(error) === SQLITE_READONLY;
}

function kindOf(error: unknown): number | undefined {
  if (!(error instanceof Error) || !("errcode" in error) || typeof error.errcode !== "number") {
    return undefined;
  }

  // The lowest byte is the kind of the error, and the rest says more about it.
  return error.errcode & 0xff;
}
