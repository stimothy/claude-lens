const WORDS_OF_STEPS = {
  remove: "cannot be removed. Remove it yourself.",
  rename: "cannot be renamed. The next start tries again.",
} as const;

/** What cannot be done to a file in the folder of the copies. */
export type BackupStep = keyof typeof WORDS_OF_STEPS;

/** Says that a copy of the database stays under a name that it should no longer have. */
export class BackupFolderError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "BackupFolderError";

  /**
   * Says what stays and what comes of it.
   *
   * @param step - What the system refused.
   * @param what - The name of the file, which is of the tool's own making, or other fixed words for what stays.
   * @param cause - The error of the system.
   */
  constructor(step: BackupStep, what: string, cause: unknown) {
    super(`${what} in the folder backups of .claude-lens ${WORDS_OF_STEPS[step]}`, { cause });
  }
}
