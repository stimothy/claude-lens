/**
 * Why something could not be followed.
 *
 * - `unreadableFolder`: a folder could not be listed, so nothing in it is followed.
 * - `unreadableFile`: a file could not be read. It is tried again with every sweep.
 * - `lineTooLong`: a line of a transcript is longer than the server is ready to hold, and was passed over.
 * - `agentFileTooLong`: the file that describes an agent is longer than such a file can sensibly be.
 * - `unknownFile`: a file of rows lies where no transcript is expected, and is not read. Below a session, only the folder
 *   of the agents is looked into, so such a file is not noticed elsewhere.
 * - `symbolicLink`: a link lies where a transcript or a folder of them can lie, which any link does that lies directly in
 *   the folder of all projects or in that of one project. Links are never followed.
 * - `notWatched`: changes are not reported as they happen, so only the sweeps find them. Without a code, this is always
 *   so on the platform.
 */
export type ProblemReason =
  | "unreadableFolder"
  | "unreadableFile"
  | "lineTooLong"
  | "agentFileTooLong"
  | "unknownFile"
  | "symbolicLink"
  | "notWatched";

/** Something that could not be followed. It never holds anything of what a file says. */
export interface FollowingProblem {
  /** The file or folder, relative to the folder of all projects, which is itself written as a dot. */
  path: string;
  /** What went wrong. */
  reason: ProblemReason;
  /** What the operating system calls the failure, such as `EACCES`, or `null` when it reported none. */
  code: string | null;
}
