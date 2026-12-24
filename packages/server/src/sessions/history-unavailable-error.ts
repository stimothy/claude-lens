/**
 * Says that the database of the history could not be read or written, such as when it is locked, when the disk is full or
 * when it is damaged. What was to be saved is not at fault, so the same can succeed later.
 *
 * Its message and its code hold nothing of what was to be saved or read.
 */
export class HistoryUnavailableError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "HistoryUnavailableError";
  /** The number that SQLite gives the failure, such as `5` for a lock, or what Node.js calls one of its own. */
  readonly code: string;

  /** Takes the reason in words that quote nothing of the history, and the error itself as the cause. */
  constructor(reason: string, code: string, options?: ErrorOptions) {
    super(`The history cannot be reached: ${reason}.`, options);
    this.code = code;
  }
}
