/** Says that a copy of the database stays although it is no longer wanted. */
export class BackupNotRemovedError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "BackupNotRemovedError";

  /**
   * Carries the error of the system.
   *
   * @param what - The name of the file, which is of the tool's own making, or other fixed words for what stays.
   */
  constructor(what: string, cause: unknown) {
    super(`${what} in the folder backups of .claude-lens cannot be removed. Remove it yourself.`, { cause });
  }
}
