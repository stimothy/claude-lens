/** Says that the database could not be brought up to date and was left as it was. */
export class MigrationError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "MigrationError";
}
