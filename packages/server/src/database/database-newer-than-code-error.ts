/** Says that a newer version of the tool has already changed the database, so this version must not touch it. */
export class DatabaseNewerThanCodeError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "DatabaseNewerThanCodeError";

  /** Compares how many migrations the database has been through with how many this code knows. */
  constructor(databaseVersion: number, codeVersion: number) {
    super(
      `The database is at version ${databaseVersion}, but this code knows only version ${codeVersion}. ` +
        "Update claude-lens and build it again.",
    );
  }
}
