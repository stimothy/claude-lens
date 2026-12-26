import { RunningTurn } from "./conversation/conversation-fact";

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
  runningTurn: RunningTurn | null;
  /**
   * How many rows the file has up to the offset, of which the problems are a part. One that was too long to be given to the
   * reader is among both.
   */
  readRows: number;
  /** What the reader did not understand from the start of the file to the offset. Each saving replaces the last one. */
  problems: ReadingProblem[];
}

/**
 * What the history gives back of a progress. It finds the prompt of the running turn among what it keeps of that turn, so
 * nobody hands the prompt over with a progress.
 */
export interface StoredProgress extends ReadingProgress {
  /** The prompt that started the running turn, or `null` when no turn is running or Claude Code gave its prompt no number. */
  runningPrompt: NumberedPrompt | null;
}

/** What tells of a prompt that Claude Code numbered whether the next one comes after a rewind. */
export interface NumberedPrompt {
  /** The row of the prompt, by its ID. */
  rowUuid: string;
  /** The number that Claude Code gave the turn of the prompt. */
  ownIndex: number;
  /** The row that the prompt follows, by its ID, or `null` when it names none. */
  followsRowUuid: string | null;
}

/** Something that the reader did not understand, with the number of rows in which it met it. */
export interface ReadingProblem {
  /** Whether the kind of the row was unknown, the row could not be read, or a part of a row that was read is unknown. */
  kind: "unknownPart" | "unknownRow" | "unreadableRow";
  /** The kind of the row or the path of the part, or `null` for a row that does not even say its kind. */
  name: string | null;
  /** In how many rows it was met. */
  rowCount: number;
}
