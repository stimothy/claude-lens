import { FilePart } from "./files/transcript-files";
import { TranscriptFile } from "./files/transcript-path";
import { hashOf, PRECEDING_BYTES, ReadPosition } from "./read-position";

/** The longest line that is handed on, in bytes. */
export const LONGEST_LINE: number = 32 * 1024 * 1024;

/** How many new bytes one step reads. Only a line that is longer makes a step read more. */
export const STEP_LENGTH: number = 256 * 1024;

const LINE_BREAK = 10;

/** One complete line of a transcript. */
export interface TranscriptLine {
  /** The line without its line break. */
  text: string;
  /** Where the line begins in the file, in bytes. */
  offset: number;
}

/** Lines that follow each other in one transcript. */
export interface AddedLines {
  /** The transcript that the lines were read from. */
  file: TranscriptFile;
  /**
   * The byte at which this step began. It is where the last one ended, and lies before the first of the lines when that
   * one follows the rest of a line that is passed over.
   */
  startOffset: number;
  /**
   * Whether the lines are the first ones of the file. It is then new, was replaced or is read again, and what a caller
   * remembers of its earlier lines no longer holds.
   */
  fromStart: boolean;
  /** The lines in the order of the file. There are none when only a line that is too long was passed over. */
  lines: TranscriptLine[];
  /** The place behind these lines. Reading goes on there once the caller has kept it. */
  position: ReadPosition;
}

/** Which bytes of a file a step has to read. */
export interface ByteRange {
  /** The first byte. */
  from: number;
  /** How many bytes at most. */
  length: number;
}

/**
 * What one step found.
 *
 * - `added`: there are new lines, or a part of a line that is too long was passed over. `more` says whether the file has
 *   bytes that the step did not reach, and `lineTooLong` whether such a line begins here.
 * - `replaced`: the file no longer holds what was read from it, so it has to be read from the start.
 * - `longerLine`: the step was too short for the next line and has to be repeated with more bytes.
 * - `nothing`: no complete line was added.
 */
export type LineStep =
  | { outcome: "added"; added: AddedLines; more: boolean; lineTooLong: boolean }
  | { outcome: "replaced" }
  | { outcome: "longerLine" }
  | { outcome: "nothing" };

/** Works out what to read: the new bytes, and before them those that show whether the file is still the same. */
export function rangeAfter(position: ReadPosition, stepLength: number): ByteRange {
  const preceding: number = precedingLengthAt(position.offset);

  return { from: position.offset - preceding, length: preceding + stepLength };
}

/**
 * Finds the complete lines among the bytes that were read with {@link rangeAfter}. An unfinished last line stays unread.
 */
export function linesAfter(position: ReadPosition, part: FilePart, file: TranscriptFile): LineStep {
  const preceding: number = precedingLengthAt(position.offset);
  if (hashOf(part.bytes.subarray(0, preceding)) !== position.precedingHash) {
    return { outcome: "replaced" };
  }

  const bytesBefore: number = position.offset - preceding;
  const lastBreak: number = part.bytes.lastIndexOf(LINE_BREAK);
  const hasLineBreak: boolean = lastBreak >= preceding;
  const newLength: number = part.bytes.length - preceding;
  const passesOver: boolean = !hasLineBreak && (position.insideSkippedLine ? newLength > 0 : newLength > LONGEST_LINE);
  const more: boolean = bytesBefore + part.bytes.length < part.state.size;
  if (!hasLineBreak && !passesOver) {
    return { outcome: more ? "longerLine" : "nothing" };
  }

  const end: number = passesOver ? part.bytes.length : lastBreak + 1;
  const newPosition: ReadPosition = {
    path: file.path,
    fileId: position.fileId,
    offset: bytesBefore + end,
    precedingHash: hashOf(part.bytes.subarray(Math.max(0, end - PRECEDING_BYTES), end)),
    insideSkippedLine: passesOver,
  };
  const lines: TranscriptLine[] = passesOver ? [] : linesBetween(part.bytes, preceding, end, bytesBefore);
  if (position.insideSkippedLine) {
    // What stands before the first line break is the rest of the line that is passed over.
    lines.shift();
  }

  return {
    outcome: "added",
    added: { file, startOffset: position.offset, fromStart: position.offset === 0, lines, position: newPosition },
    more,
    lineTooLong: passesOver && !position.insideSkippedLine,
  };
}

function precedingLengthAt(offset: number): number {
  return Math.min(offset, PRECEDING_BYTES);
}

function linesBetween(bytes: Buffer, start: number, end: number, bytesBefore: number): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  let lineStart: number = start;
  while (lineStart < end) {
    const lineEnd: number = bytes.indexOf(LINE_BREAK, lineStart);
    lines.push({ text: bytes.toString("utf8", lineStart, lineEnd), offset: bytesBefore + lineStart });
    lineStart = lineEnd + 1;
  }

  return lines;
}
