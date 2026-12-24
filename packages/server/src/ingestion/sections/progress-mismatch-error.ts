/**
 * Says that lines do not follow the place up to which the history has read their file, such as when another program has
 * saved something of the file meanwhile. Saving them would give them the wrong turn and count rows wrongly.
 */
export class ProgressMismatchError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "ProgressMismatchError";

  /** Compares the byte that the history has reached with the one at which the lines begin. */
  constructor(storedOffset: number, startOffset: number) {
    super(`The history has read the file up to byte ${storedOffset}, but the new lines begin at byte ${startOffset}.`);
  }
}
