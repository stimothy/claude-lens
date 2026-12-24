import { ProblemReason } from "./following-problem";

/** Says that something other than a file lies where one was listed, or on the way to it, so that it was not read. */
export class UnfollowedPathError extends Error {
  /** What a log shows before the message, in place of the general "Error". */
  override name = "UnfollowedPathError";
  /** What is in the way: the file itself or a folder above it, written like the path of a file. */
  readonly path: string;
  /** What lies there instead. */
  readonly reason: Extract<ProblemReason, "symbolicLink" | "notAFile">;

  /** Keeps what is in the way and what it is. */
  constructor(path: string, reason: Extract<ProblemReason, "symbolicLink" | "notAFile">) {
    super(`No file is read at this path: ${reason}.`);
    this.path = path;
    this.reason = reason;
  }
}
