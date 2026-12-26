import { isDamaged, isFull, isReadOnly, isUnopenable } from "../sqlite-failure";

// What Node.js calls the failures of the system. ENOTDIR and EEXIST mean that something else has the name of the folder,
// and ENOENT that a link in its place leads nowhere.
const NO_ROOM: readonly string[] = ["ENOSPC", "EDQUOT"];
const NOT_WRITABLE: readonly string[] = ["EACCES", "EPERM", "EROFS", "ENOTDIR", "EEXIST", "ENOENT"];

// What the user is told of each failure: why there is no copy, and what to do about it. No sentence comes from SQLite or
// from the system, because theirs quote the path.
const WORDS: Record<BackupFailure, BackupWords> = {
  damaged: {
    reason: "history.db is damaged",
    advice:
      "The README of claude-lens says how to put an earlier copy in its place. Without one, move history.db into a new " +
      "folder in .claude-lens, together with history.db-wal, history.db-shm and history.db-journal if they are there, " +
      "and claude-lens begins a new history.",
  },
  failedCheck: {
    reason: "the copy did not pass its check, although history.db does",
    advice: "Start claude-lens again. If this comes back, the disk may be damaged.",
  },
  nameTaken: {
    reason: "a file with the name of the copy is there already",
    advice: "Start claude-lens again.",
  },
  noRoom: {
    reason: "the disk has no room for the copy",
    advice: "Make room for a file as large as history.db, and start claude-lens again.",
  },
  notWritable: {
    reason: "the folder backups in .claude-lens cannot be made or written to",
    advice:
      "Make sure that it is a folder, or a link to one, that your user can write to, and start claude-lens again.",
  },
  unknown: {
    reason: "the copy failed",
    advice: "Start claude-lens again.",
  },
};

/** Why there is no copy of the database. */
export type BackupFailure = "damaged" | "failedCheck" | "nameTaken" | "noRoom" | "notWritable" | "unknown";

interface BackupWords {
  reason: string;
  advice: string;
}

/** Says that the database could not be copied before a migration, so that none has run and it is as it was. */
export class BackupError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "BackupError";

  /** Tells the failure in fixed words, and carries the error behind it if there is one. */
  constructor(failure: BackupFailure, options?: ErrorOptions) {
    const { reason, advice }: BackupWords = WORDS[failure];
    super(
      "The history has to be copied before this version of claude-lens changes its tables, " +
        `but ${reason}. Nothing in the history was changed. ${advice}`,
      options,
    );
  }

  /** Works out what an error of SQLite or of the system means for the copy. An error of this class stays as it is. */
  static from(error: unknown): BackupError {
    return error instanceof BackupError ? error : new BackupError(failureOf(error), { cause: error });
  }
}

function failureOf(error: unknown): BackupFailure {
  const code: string = error instanceof Error && "code" in error ? String(error.code) : "";
  if (isDamaged(error)) {
    return "damaged";
  }
  if (isFull(error) || NO_ROOM.includes(code)) {
    return "noRoom";
  }
  if (isReadOnly(error) || isUnopenable(error) || NOT_WRITABLE.includes(code)) {
    return "notWritable";
  }

  return "unknown";
}
