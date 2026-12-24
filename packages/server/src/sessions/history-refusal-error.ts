/**
 * Says that the history refuses what was to be saved for what it says, such as a value that breaks a constraint. The same
 * would be refused each time.
 *
 * Its message and its code hold nothing of what was to be saved.
 */
export class HistoryRefusalError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "HistoryRefusalError";
  /** The number that SQLite gives the refusal, which also tells the kind of constraint, such as `2067` for a unique one. */
  readonly code: string;

  /** Takes the reason in words that quote nothing of what was to be saved, and the error itself as the cause. */
  constructor(reason: string, code: string, options?: ErrorOptions) {
    super(`The history refuses what was to be saved: ${reason}.`, options);
    this.code = code;
  }
}
