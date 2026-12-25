/** Says that the log cannot be opened, so that nobody would hear what a server in the background has to say. */
export class LogUnusableError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "LogUnusableError";

  /** Carries the error of the system. */
  constructor(cause: unknown) {
    super("The log cannot be opened.", { cause });
  }
}
