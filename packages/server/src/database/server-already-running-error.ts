/** Says that another server, of whatever version, uses the same data folder, so this one must not touch the history. */
export class ServerAlreadyRunningError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "ServerAlreadyRunningError";

  /** Carries the error of SQLite. */
  constructor(cause: unknown) {
    super("Another claude-lens server already runs and keeps its history in the same folder.", { cause });
  }
}
