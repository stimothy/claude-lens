/**
 * What the reading of the transcripts does.
 *
 * - `reading`: it has not yet read all that was there when it began, or began again after a pause. Sums can still grow.
 * - `following`: it has caught up, and reads what is added.
 * - `paused`: it could not go on, and tries again by itself after a while.
 * - `stopped`: it has not begun, or has ended with the server.
 */
export type ReadingActivity = "following" | "paused" | "reading" | "stopped";

/**
 * Whether the folder is there in which Claude Code keeps its transcripts.
 *
 * - `missing`: the server has found no such folder. This is no problem: Claude Code makes the folder when it is first used.
 * - `present`: it is there, or the server has not looked yet. When it cannot be read, that is among the problems.
 */
export type TranscriptsFolder = "missing" | "present";

/** An error, with nothing of what a session says. */
export interface ReadingFailure {
  /** The class of the error, such as `TypeError`, or `<withheld>` when it does not look like a name. */
  errorClass: string;
  /** What the thrower calls the failure, such as `EACCES`, or `null` when it gave no such name. */
  code: string | null;
  /** What the error says, or `null` unless its class is known to quote nothing of a session. */
  message: string | null;
  /** When it happened, in the form of ISO 8601. */
  time: string;
}

/** A transcript that is passed over, because a part of it could not be saved. The next start of the reading tries again. */
export interface FileSetAside {
  /** The session that the transcript belongs to. */
  sessionId: string;
  /** The agent that the transcript belongs to, or `null` for the main conversation. */
  agentId: string | null;
  /** What went wrong. */
  failure: ReadingFailure;
}

/**
 * Why something cannot be followed.
 *
 * - `unreadableFolder`: a folder cannot be listed, so nothing in it is read.
 * - `unreadableFile`: a file cannot be opened.
 * - `agentFileTooLong`: the small file that describes an agent is longer than such a file can sensibly be.
 * - `unknownFile`: a file of rows lies where no transcript is expected, and is not read.
 * - `symbolicLink`: a link lies where a transcript or a folder of them can lie, and is not followed.
 * - `notAFile`: something else, such as a named pipe, has taken the place of a file, and is not read.
 * - `notWatched`: the system does not tell of changes, so the server finds them a little later, by looking from time to time.
 *   Without a code, this is always so on the platform.
 */
export type FollowingProblemKind =
  | "agentFileTooLong"
  | "notAFile"
  | "notWatched"
  | "symbolicLink"
  | "unknownFile"
  | "unreadableFile"
  | "unreadableFolder";

/** Something that cannot be followed at the moment. It does not say where, because a path can name a folder of the user. */
export interface FollowingProblem {
  /** What is wrong. */
  kind: FollowingProblemKind;
  /** What the operating system calls the failure, such as `EACCES`, or `null` when it gave no such name. */
  code: string | null;
  /** The session that the file or folder belongs to, or `null` when its place does not say it. */
  sessionId: string | null;
  /** Since when the server knows of it, in the form of ISO 8601. */
  since: string;
}

/** The same thing that was not understood or not saved, in all the small files about agents that have it. */
export interface AgentFileProblem {
  /**
   * What the name says.
   *
   * - `unknownPart`: a field is unknown, or a known one is missing or held back.
   * - `unreadableFile`: the file could not be read because of this field, or without a name, because it is no JSON object.
   * - `unsavedFile`: the file was read and could not be saved. The name is the class of the error.
   */
  kind: "unknownPart" | "unreadableFile" | "unsavedFile";
  /** The name of the field or of the class of the error, or `null` when there is none. */
  name: string | null;
  /** In how many files it was met. */
  files: number;
}

/** The start of a list that can be very long. */
export interface Excerpt<Item> {
  /** The first items of the list, at most 100. */
  items: Item[];
  /** How many items the whole list has. */
  total: number;
}

/** What went wrong inside the server when it was to tell the pages of a change. */
export interface NoticeFailure {
  /** The last error. */
  failure: ReadingFailure;
  /** How often that happened since the server started. */
  count: number;
}

/** How the reading of the transcripts goes. */
export interface ReadingState {
  /** What the reading does. */
  activity: ReadingActivity;
  /** Why the reading pauses, or `null` when it does not. */
  pausedBy: ReadingFailure | null;
  /** Whether the folder of the transcripts is there. */
  transcriptsFolder: TranscriptsFolder;
  /** The transcripts that are set aside, the last one first. */
  filesSetAside: Excerpt<FileSetAside>;
  /** What cannot be followed at the moment, the newest first. */
  problems: Excerpt<FollowingProblem>;
  /** What was not understood in the small files about agents, what most files have first. */
  agentFileProblems: Excerpt<AgentFileProblem>;
  /** What went wrong when pages were to be told, or `null` when nothing did. It holds the reading up in no way. */
  noticeFailure: NoticeFailure | null;
}
