/**
 * Why something could not be followed.
 *
 * - `unreadableFolder`: a folder could not be listed, so nothing in it is followed.
 * - `unreadableFile`: a file could not be read. It is tried again with every sweep.
 * - `lineTooLong`: a line of a transcript is longer than the server is ready to hold, and was passed over.
 * - `agentFileTooLong`: the file that describes an agent is longer than such a file can sensibly be.
 * - `unknownFile`: a file of rows lies where no transcript is expected, and is not read. Of the folders of a
 *   session, only that of the agents is looked into, so such a file is not noticed in another one.
 * - `symbolicLink`: a link lies where a transcript or a folder of them can lie, or is named like a transcript in the
 *   folder of a session. In the folder of all projects, in that of one project and below that of the agents, any link
 *   counts. A link that is found is not followed.
 * - `notAFile`: something else, such as a named pipe, has taken the place of a file since that was listed, and is not read.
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
  | "notAFile"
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
