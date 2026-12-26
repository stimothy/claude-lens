const SQLITE_BUSY = 5;
const SQLITE_READONLY = 8;
const SQLITE_CORRUPT = 11;
const SQLITE_FULL = 13;
const SQLITE_CANTOPEN = 14;
const SQLITE_NOTADB = 26;

/** Tells whether SQLite failed only because another connection holds a lock, so that a later try can succeed. */
export function isLocked(error: unknown): boolean {
  return kindOf(error) === SQLITE_BUSY;
}

/** Tells whether SQLite failed because it can only read the file. */
export function isReadOnly(error: unknown): boolean {
  return kindOf(error) === SQLITE_READONLY;
}

/** Tells whether SQLite failed because it can neither open nor create the file. */
export function isUnopenable(error: unknown): boolean {
  return kindOf(error) === SQLITE_CANTOPEN;
}

/** Tells whether SQLite failed because the disk has no room left. */
export function isFull(error: unknown): boolean {
  return kindOf(error) === SQLITE_FULL;
}

/** Tells whether SQLite failed because what the file holds is damaged or is no database. */
export function isDamaged(error: unknown): boolean {
  const kind: number | undefined = kindOf(error);

  return kind === SQLITE_CORRUPT || kind === SQLITE_NOTADB;
}

function kindOf(error: unknown): number | undefined {
  if (!(error instanceof Error) || !("errcode" in error) || typeof error.errcode !== "number") {
    return undefined;
  }

  // The lowest byte is the kind of the error, and the rest says more about it.
  return error.errcode & 0xff;
}
