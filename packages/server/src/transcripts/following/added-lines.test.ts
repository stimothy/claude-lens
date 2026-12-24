import { expect, test } from "vitest";

import { AddedLines, ByteRange, linesAfter, LineStep, rangeAfter, TranscriptLine } from "./added-lines";
import { FilePart } from "./files/transcript-files";
import { TranscriptFile } from "./files/transcript-path";
import { hashOf, ReadPosition, startOfFile } from "./read-position";

const FILE: TranscriptFile = { path: "bakery/session-1.jsonl", sessionId: "session-1", agentId: null };
const LONGEST_LINE = 33_554_432;
const PRECEDING_BYTES = 1024;
const START: ReadPosition = startOfFile(FILE.path, "7");
// These are made here and not in a test, because a test has a time limit, and making so many bytes takes long on a busy
// machine.
const LINE_OF_GREATEST_LENGTH: Buffer = Buffer.concat([Buffer.alloc(LONGEST_LINE, "x"), Buffer.from("\n")]);
const LINE_BEYOND_GREATEST_LENGTH: Buffer = Buffer.alloc(LONGEST_LINE + 1, "x");

test.each([
  { about: "an empty file", content: "", texts: null },
  { about: "an unfinished line alone", content: "flour", texts: null },
  { about: "a finished line", content: "flour\n", texts: ["flour"] },
  { about: "an unfinished line behind a finished one", content: "flour\nwat", texts: ["flour"] },
  { about: "an empty line", content: "flour\n\nwater\n", texts: ["flour", "", "water"] },
  { about: "a carriage return", content: "flour\r\n", texts: ["flour\r"] },
])("$about is read as it stands", ({ content, texts }: { content: string; texts: string[] | null }): void => {
  const step: LineStep = stepThrough(content, START);

  expect(step.outcome === "added" ? textsOf(step.added) : null).toEqual(texts);
});

test("bytes that are no UTF-8 are replaced and do not stop the line", (): void => {
  const step: LineStep = stepThrough(Buffer.from([0x61, 0xff, 0x62, 0x0a]), START);

  expect(textsOf(addedBy(step))).toEqual(["a\ufffdb"]);
});

test("a character that is cut in two at the end of a step is read whole by the next one", (): void => {
  const content = "flour\nwäter\n";
  const cutInsideTheCharacter: number = Buffer.byteLength("flour\nw") + 1;

  const first: AddedLines = addedBy(stepThrough(content, START, cutInsideTheCharacter));
  const second: AddedLines = addedBy(stepThrough(content, first.position));

  expect([...first.lines, ...second.lines]).toEqual([
    { text: "flour", offset: 0 },
    { text: "wäter", offset: 6 },
  ]);
});

test("a step says whether it reached the end of the file", (): void => {
  const partOfTheFile: LineStep = stepThrough("flour\nwater\n", START, 8);
  const theWholeFile: LineStep = stepThrough("flour\nwat", START);

  expect(partOfTheFile).toMatchObject({ outcome: "added", more: true });
  expect(theWholeFile).toMatchObject({ outcome: "added", more: false });
});

test("a step that ends inside the first line asks for more bytes", (): void => {
  const step: LineStep = stepThrough("flour\n", START, 3);

  expect(step).toEqual({ outcome: "longerLine" });
});

test.each([
  { about: "before the hashed length is reached", length: PRECEDING_BYTES - 2 },
  { about: "at the hashed length", length: PRECEDING_BYTES - 1 },
  { about: "beyond the hashed length", length: PRECEDING_BYTES },
])("a position $about still fits the file when it has grown", ({ length }: { length: number }): void => {
  const firstLine = `${"x".repeat(length)}\n`;

  const { position }: AddedLines = addedBy(stepThrough(firstLine, START));
  const next: LineStep = stepThrough(`${firstLine}water\n`, position);

  expect(position.offset).toBe(length + 1);
  expect(addedBy(next)).toMatchObject({
    startOffset: length + 1,
    fromStart: false,
    lines: [{ text: "water", offset: length + 1 }],
  });
});

test.each([
  { about: "a byte right before the offset", content: `${"x".repeat(1998)}y\nwater\n` },
  { about: "the first of the hashed bytes", content: `${"x".repeat(976)}y${"x".repeat(1022)}\nwater\n` },
  { about: "a row removed far before the offset", content: `${"x".repeat(1900)}\n${"z".repeat(500)}\n` },
  { about: "a file that ends before the offset", content: "x".repeat(1500) },
  { about: "a file that ends before the hashed bytes", content: "x" },
  { about: "a file that is now empty", content: "" },
])("$about shows that a file was replaced", ({ content }: { content: string }): void => {
  const { position }: AddedLines = addedBy(stepThrough(`${"x".repeat(1999)}\n`, START));

  const step: LineStep = stepThrough(content, position);

  expect(step).toEqual({ outcome: "replaced" });
});

test("a change before the hashed bytes goes unnoticed, because only 1,024 bytes are compared", (): void => {
  const { position }: AddedLines = addedBy(stepThrough(`${"x".repeat(1999)}\n`, START));

  const step: LineStep = stepThrough(`${"x".repeat(975)}y${"x".repeat(1023)}\n`, position);

  expect(step).toEqual({ outcome: "nothing" });
});

test("a position holds the hash of what was read and not its text", (): void => {
  const { position }: AddedLines = addedBy(stepThrough("a secret\n", START));

  expect(position).toEqual({
    path: FILE.path,
    fileId: "7",
    offset: 9,
    precedingHash: "d4ea4551e9ff2cf56303875b1901fb8608a6164260c3b20c0976c7b606a4efc0",
    insideSkippedLine: false,
  });
});

test("a line of the greatest length is handed on", (): void => {
  const step: LineStep = stepThrough(LINE_OF_GREATEST_LENGTH, START, LONGEST_LINE + 1);

  expect(step).toMatchObject({ outcome: "added", lineTooLong: false });
  expect(addedBy(step).lines[0]?.text).toHaveLength(LONGEST_LINE);
});

test("an unfinished line of the greatest length may still end and is not passed over", (): void => {
  const step: LineStep = stepThrough(LINE_OF_GREATEST_LENGTH.subarray(0, -1), START, LONGEST_LINE + 1);

  expect(step).toEqual({ outcome: "nothing" });
});

test("a line beyond the greatest length is passed over without its text", (): void => {
  const step: LineStep = stepThrough(LINE_BEYOND_GREATEST_LENGTH, START, LONGEST_LINE + 1);

  expect(step).toMatchObject({
    outcome: "added",
    lineTooLong: true,
    added: {
      startOffset: 0,
      fromStart: true,
      lines: [],
      position: { offset: LONGEST_LINE + 1, insideSkippedLine: true },
    },
  });
});

test.each([
  { about: "nothing was added", added: "", expected: null },
  { about: "the line goes on", added: "xx", expected: { texts: [], insideSkippedLine: true } },
  { about: "the line ends", added: "xx\n", expected: { texts: [], insideSkippedLine: false } },
  { about: "a line break follows at once", added: "\n", expected: { texts: [], insideSkippedLine: false } },
  {
    about: "other lines follow",
    added: "xx\nflour\nwat",
    expected: { texts: ["flour"], insideSkippedLine: false },
  },
])("inside a line that is passed over, when $about", ({ added, expected }: SkippedLineCase): void => {
  const before = "flour\nxxxx";
  const position: ReadPosition = {
    ...START,
    offset: before.length,
    precedingHash: hashOf(Buffer.from(before)),
    insideSkippedLine: true,
  };

  const step: LineStep = stepThrough(before + added, position);

  expect(
    step.outcome === "added"
      ? { texts: textsOf(step.added), insideSkippedLine: step.added.position.insideSkippedLine }
      : null,
  ).toEqual(expected);
  expect(step.outcome === "added" ? step.added.startOffset : before.length).toBe(before.length);
  expect(step).not.toMatchObject({ lineTooLong: true });
});

interface SkippedLineCase {
  added: string;
  expected: { texts: string[]; insideSkippedLine: boolean } | null;
}

function stepThrough(content: string | Buffer, position: ReadPosition, stepLength: number = 4096): LineStep {
  const bytes: Buffer = typeof content === "string" ? Buffer.from(content) : content;
  const { from, length }: ByteRange = rangeAfter(position, stepLength);
  const part: FilePart = {
    state: { fileId: position.fileId, size: bytes.length, modifiedAt: 1n },
    bytes: bytes.subarray(from, from + length),
  };

  return linesAfter(position, part, FILE);
}

function addedBy(step: LineStep): AddedLines {
  if (step.outcome !== "added") {
    throw new Error(`The step added no lines: ${step.outcome}.`);
  }

  return step.added;
}

function textsOf(added: AddedLines): string[] {
  return added.lines.map(({ text }: TranscriptLine): string => text);
}
