/** Says that the lock file cannot be written to, so that a server could not keep another one off the history. */
export class LockFileReadOnlyError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "LockFileReadOnlyError";

  /** Carries the error of SQLite. */
  constructor(cause: unknown) {
    super(
      "The file server.lock beside the history cannot be written to, so it would not keep a second server away. " +
        "Allow your user to write to it.",
      { cause },
    );
  }
}
