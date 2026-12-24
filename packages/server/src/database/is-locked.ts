const SQLITE_BUSY = 5;

/** Tells whether SQLite failed only because another connection holds a lock, so that a later try can succeed. */
export function isLocked(error: unknown): boolean {
  if (!(error instanceof Error) || !("errcode" in error) || typeof error.errcode !== "number") {
    return false;
  }

  // The lowest byte is the kind of the error, and the rest says more about it.
  return (error.errcode & 0xff) === SQLITE_BUSY;
}
