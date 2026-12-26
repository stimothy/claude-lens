const WORDS = {
  inTheWay: "is in the way of a copy that should get this name. Move it elsewhere.",
  notRemoved: "cannot be removed. Remove it yourself.",
  notRenamed: "cannot be renamed. The next start tries again.",
} as const;

/** What is wrong with a file in the folder of the copies. */
export type BackupFolderProblem = keyof typeof WORDS;

/** Says that a file stays in the folder of the copies under a name that it should not have. It stops nothing. */
export class BackupFolderError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "BackupFolderError";

  /**
   * Tells the problem in fixed words, and carries the error of the system behind it if there is one.
   *
   * @param problem - What is wrong with the file.
   * @param what - The name of the file, which has the form of the tool's own names, or other fixed words for what stays.
   * @param options - The error of the system as the cause.
   */
  constructor(problem: BackupFolderProblem, what: string, options?: ErrorOptions) {
    super(`${what} in the folder backups of .claude-lens ${WORDS[problem]}`, options);
  }
}
