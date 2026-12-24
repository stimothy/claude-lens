import { createHash } from "node:crypto";

/** How many bytes before an offset are compared to tell whether a file still holds what was read from it. */
export const PRECEDING_BYTES = 1024;

/**
 * How far a transcript has been read. It is made of plain values, so that a caller can keep it and give it back after a
 * restart, and it holds nothing of what the transcript says.
 */
export interface ReadPosition {
  /** Where the transcript was when it was read, for a person who looks at the position. It does not identify the file. */
  path: string;
  /** Identifies the file, together with the hash. */
  fileId: string;
  /** How many bytes have been read. The next line begins there. */
  offset: number;
  /** The SHA-256 of the last bytes before the offset, up to 1,024 of them. */
  precedingHash: string;
  /** Whether the offset lies inside a line that is too long to be handed on, so that the rest of it is passed over too. */
  insideSkippedLine: boolean;
}

/** The position of a file from which nothing has been read. */
export function startOfFile(path: string, fileId: string): ReadPosition {
  return { path, fileId, offset: 0, precedingHash: hashOf(Buffer.alloc(0)), insideSkippedLine: false };
}

/** Shortens the bytes before an offset into what a {@link ReadPosition} keeps of them. */
export function hashOf(precedingBytes: Buffer): string {
  return createHash("sha256").update(precedingBytes).digest("hex");
}
