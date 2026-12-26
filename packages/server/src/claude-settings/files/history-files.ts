import { HistorySize } from "@claude-lens/contract";

/** The files in which the tool keeps its history. */
export interface HistoryFiles {
  /** Tells how large the files are at this moment, without opening one. A size that cannot be told is `null`. */
  size(): Promise<HistorySize>;
}
