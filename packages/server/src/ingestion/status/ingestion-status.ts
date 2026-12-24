import { TranscriptFile } from "../../transcripts";
import { IngestionFailure } from "./ingestion-failure";
import { CountedSmallFileProblem } from "./small-file-problems";

/**
 * What the ingestion does.
 *
 * - `reading`: it has not yet read all that was there when it began, or began again after a pause. Sums can still grow.
 * - `following`: it has caught up, and reads what is added.
 * - `paused`: it could not go on, and tries again after a while. `failure` says why.
 * - `stopped`: it has not begun, or has ended.
 */
export type IngestionActivity =
  { name: "following" } | { name: "paused"; failure: IngestionFailure } | { name: "reading" } | { name: "stopped" };

/**
 * A transcript whose lines are passed over since one of its sections could not be made or was refused by the history. What
 * was saved of it stays, and the next start of the reading tries again from there.
 *
 * It stands for the file and not for its path, which is the one that the file had when it was set aside. It therefore stays
 * until that next start also when the file was moved or deleted, or when another file took its place.
 */
export interface FileSetAside extends TranscriptFile {
  /** What went wrong with the section. */
  failure: IngestionFailure;
}

/** What went wrong in code that hears of the ingestion. */
export interface ListenerFailure {
  /** The last error that it threw. */
  failure: IngestionFailure;
  /** How often it threw one since the ingestion was made. */
  count: number;
}

/** How the reading of the transcripts goes, at the moment when it was asked for. */
export interface IngestionStatus {
  /** What the ingestion does. */
  activity: IngestionActivity;
  /** The transcripts that are set aside. Many with the same class of error point to a fault that is not in the files. */
  filesSetAside: FileSetAside[];
  /** What was not understood in the small files of agents. The history does not keep it. */
  smallFileProblems: CountedSmallFileProblem[];
  /** What went wrong in the listeners, or `null` when nothing did. It holds nothing up. */
  listenerFailure: ListenerFailure | null;
}
