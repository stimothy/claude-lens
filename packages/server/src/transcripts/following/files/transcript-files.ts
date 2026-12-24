import { FollowingProblem } from "./following-problem";
import { FollowedFile } from "./transcript-path";
import { UnreadablePathError } from "./unreadable-path-error";

/**
 * What following needs of the folder in which Claude Code keeps the sessions of all projects. It can only look: there is
 * no way through it to change, lock, move or delete anything.
 */
export interface TranscriptFiles {
  /** Finds every followed file. What cannot be looked at is listed among the problems and hides nothing else. */
  list(): Promise<TranscriptListing>;
  /**
   * Reads up to `length` bytes of a file from the byte `from` on, or gives `null` if the file is gone.
   *
   * @throws {@link UnreadablePathError} if the file is there and cannot be read.
   * @throws `UnfollowedPathError` if a link or anything else that is no file has taken its place, or if a link has
   *   taken that of a folder above it.
   */
  read(path: string, from: number, length: number): Promise<FilePart | null>;
  /**
   * Starts to say when it is worth looking. A hint names the path that changed, or `null` when it is not known. Hints
   * can be missing, late or about nothing. After a failure no more hints come. Gives `null` where files are not watched
   * at all, because that could disturb Claude Code.
   *
   * @throws {@link UnreadablePathError} if the folder cannot be watched.
   */
  watch(onHint: (path: string | null) => void, onFailure: (error: UnreadablePathError) => void): FileWatch | null;
}

/** Everything that one look through the folders found. */
export interface TranscriptListing {
  /** The files to follow, in no particular order. */
  files: ListedFile[];
  /** What was passed over, and why. */
  problems: FollowingProblem[];
}

/** What tells one state of a file from another without reading it. */
export interface FileState {
  /**
   * Identifies the file, whatever its path. A file that is moved keeps it, and one whose place another file takes does
   * not. A new file can get the one of a removed file. Nothing but equality can be read from it.
   */
  fileId: string;
  /** The length in bytes. */
  size: number;
  /** When the content last changed, in nanoseconds since 1970. */
  modifiedAt: bigint;
}

/** A followed file in the state in which it was found. */
export interface ListedFile {
  /** What the file is. */
  file: FollowedFile;
  /** How the file was when it was listed. */
  state: FileState;
}

/** Some bytes of a file. */
export interface FilePart {
  /** How the file was just before the bytes were read. It is the state of the very file that they come from. */
  state: FileState;
  /** The bytes, fewer than asked for where the file ends. */
  bytes: Buffer;
}

/** A running watch. */
export interface FileWatch {
  /** Ends the watch. */
  close(): void;
}
