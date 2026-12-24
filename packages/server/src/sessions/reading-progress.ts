/** Where the reading of a transcript stands, and what it has to know to go on from there. */
export interface ReadingProgress {
  /** Identifies the file, also after it was moved. Only the code that follows the files knows what it is made of. */
  fileId: string;
  /** Where the file was last seen. */
  path: string;
  /** How many bytes of the file have been read. */
  offset: number;
  /** The hash of the bytes just before the offset, which tells the file from another one that has taken its place. */
  precedingHash: string;
  /** Whether the offset lies inside a line that is too long to be read and is being skipped. */
  insideSkippedLine: boolean;
  /** The version of the reader that read the file. A newer one may read more from the same rows. */
  readerVersion: number;
  /** The turn that was running at the offset, or `null` before the first one. */
  runningTurnIndex: number | null;
}
