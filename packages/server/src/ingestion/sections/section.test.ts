import { expect, test } from "vitest";

import { ApiCall, RunningTurn, StoredProgress, TranscriptSection } from "../../sessions";
import { mainOf } from "../../sessions/transcript-section.test-helper";
import { AddedLines, startOfFile, TranscriptLine } from "../../transcripts";
import { callRow, promptRow, rowLine, SESSION_ID } from "../../transcripts/rows/row-builders.test-helper";
import { READER_VERSION } from "../reader-version";
import { aStep, aStoredProgress, MAIN_FILE, onlySectionFrom } from "./made-up-step.test-helper";
import { ProgressMismatchError } from "./progress-mismatch-error";
import { sectionsFrom } from "./section";

const MOST_CALLS = 2500;
const MOST_ROWS = 25_000;
const STORED_TURN: RunningTurn = { owner: mainOf(SESSION_ID), turnIndex: 4 };
const CALL: string = rowLine(callRow());
const EMPTY_LINE = "";
// Of all lines this one is read the fastest, so a part full of it costs a test the least.
const LINE_WITHOUT_A_FACT = '{"type":"mode"}';
const FROM_AN_OLD_PLACE: StoredProgress = aStoredProgress({
  readerVersion: READER_VERSION + 1,
  path: "bakery/old-place.jsonl",
  problems: [{ kind: "unreadableRow", name: null, rowCount: 1 }],
});

// Reading a full part takes seconds on a busy machine, so every one is read here, where no test has a time limit yet.
const ONE_CALL_TOO_MANY: TranscriptSection[] = [...sectionsFrom(aStep(linesOf(CALL, MOST_CALLS + 1)), null)];
const FULL_OF_ROWS: TranscriptSection[] = [...sectionsFrom(aStep(linesOf(LINE_WITHOUT_A_FACT, MOST_ROWS)), null)];
const ONE_ROW_TOO_MANY: TranscriptSection[] = [
  ...sectionsFrom(aStep([...linesOf(LINE_WITHOUT_A_FACT, MOST_ROWS), CALL]), null),
];
const STEP_OF_TWO_PARTS: AddedLines = stepOfTwoParts(100);
const TWO_PARTS: TranscriptSection[] = [...sectionsFrom(STEP_OF_TWO_PARTS, FROM_AN_OLD_PLACE)];
const WITHIN_A_TURN: StoredProgress = aStoredProgress({ runningTurn: STORED_TURN });
const TWO_PARTS_FROM_THE_START: TranscriptSection[] = [...sectionsFrom(stepOfTwoParts(0), WITHIN_A_TURN)];
const LINES_READ_FOR_ONE_PART: number[] = linesReadForOnePart(stepOfTwoParts(0));

test("reading goes on with the turn, the rows and the problems that are stored", (): void => {
  const stored: StoredProgress = aStoredProgress({
    runningTurn: STORED_TURN,
    problems: [{ kind: "unreadableRow", name: null, rowCount: 1 }],
  });
  const step: AddedLines = aStep([CALL, EMPTY_LINE], MAIN_FILE, 100);

  const section: TranscriptSection = onlySectionFrom(step, stored);

  expect(section.calls).toMatchObject([{ turn: STORED_TURN }]);
  expect(section.progress).toEqual({
    ...step.position,
    readerVersion: READER_VERSION,
    runningTurn: STORED_TURN,
    readRows: 5,
    problems: [{ kind: "unreadableRow", name: null, rowCount: 2 }],
  });
});

test.each<[string, StoredProgress | null]>([
  ["nothing is stored", null],
  [
    "the file was replaced",
    aStoredProgress({ runningTurn: STORED_TURN, problems: [{ kind: "unknownRow", name: "oven", rowCount: 1 }] }),
  ],
])(
  "a file is read from its start without a turn, rows or problems when %s",
  (_case: string, stored: StoredProgress | null): void => {
    const step: AddedLines = aStep([CALL]);

    const section: TranscriptSection = onlySectionFrom(step, stored);

    expect(section.calls).toMatchObject([{ turn: null }]);
    expect(section.progress).toMatchObject({ runningTurn: null, readRows: 1, problems: [] });
  },
);

test.each<[string, AddedLines, StoredProgress | null, number]>([
  ["before the stored place", aStep([CALL], MAIN_FILE, 99), aStoredProgress(), 100],
  ["behind the stored place", aStep([CALL], MAIN_FILE, 101), aStoredProgress(), 100],
  ["behind the stored place without a line", aStep([], MAIN_FILE, 101), aStoredProgress(), 100],
  ["within a file that the history does not know", aStep([CALL], MAIN_FILE, 100), null, 0],
])(
  "a step that begins %s is refused",
  (_case: string, step: AddedLines, stored: StoredProgress | null, storedOffset: number): void => {
    const refusal = new ProgressMismatchError(storedOffset, step.startOffset);

    expect((): TranscriptSection => onlySectionFrom(step, stored)).toThrow(refusal);
  },
);

test.each<[string, boolean, boolean, number]>([
  ["begins", false, true, 1],
  ["goes on", true, true, 0],
  ["ends", true, false, 0],
])(
  "a line that is too long is counted when it %s only if that is its beginning",
  (_case: string, wasInside: boolean, isInside: boolean, expected: number): void => {
    const step: AddedLines = aStep([], MAIN_FILE, 100);
    step.position.insideSkippedLine = isInside;

    const { progress }: TranscriptSection = onlySectionFrom(step, aStoredProgress({ insideSkippedLine: wasInside }));

    expect(progress).toMatchObject({ insideSkippedLine: isInside, readRows: 3 + expected });
    expect(progress.problems).toEqual(
      expected === 0 ? [] : [{ kind: "unreadableRow", name: "<tooLong>", rowCount: expected }],
    );
  },
);

test("a replaced file forgets the line that was being passed over", (): void => {
  const step: AddedLines = aStep([]);
  step.position.insideSkippedLine = true;

  const { progress }: TranscriptSection = onlySectionFrom(step, aStoredProgress({ insideSkippedLine: true }));

  expect(progress).toMatchObject({
    readRows: 1,
    problems: [{ kind: "unreadableRow", name: "<tooLong>", rowCount: 1 }],
  });
});

test("a section ends at 2,500 calls", (): void => {
  const callsInEach: number[] = ONE_CALL_TOO_MANY.map(({ calls }: TranscriptSection): number => calls.length);

  expect(callsInEach).toEqual([MOST_CALLS, 1]);
});

test("a section ends at 25,000 rows, and no empty one follows when the step ends there too", (): void => {
  const [first, second, ...others]: TranscriptSection[] = ONE_ROW_TOO_MANY;

  expect(FULL_OF_ROWS).toHaveLength(1);
  expect(first?.calls).toHaveLength(0);
  expect(second?.calls).toHaveLength(1);
  expect(others).toEqual([]);
});

test("only the last part of a step moves the progress on, and the turn, rows and problems go from part to part", (): void => {
  const [first, last]: TranscriptSection[] = TWO_PARTS;

  // The file has moved, and the old path may belong to another one by now, whose progress must stay.
  expect(first?.progress).toEqual({ ...FROM_AN_OLD_PLACE, path: MAIN_FILE.path, runningPrompt: undefined });
  expect(first?.turns).toMatchObject([{ turnIndex: 1 }]);
  expect(last?.turns).toEqual([]);
  expect(last?.starts).toHaveLength(1);
  expect(last?.calls.map(({ turn }: ApiCall): number | undefined => turn?.turnIndex)).toEqual([1]);
  expect(last?.progress).toEqual({
    ...STEP_OF_TWO_PARTS.position,
    readerVersion: READER_VERSION,
    runningTurn: { owner: mainOf(SESSION_ID), turnIndex: 1 },
    readRows: 3 + STEP_OF_TWO_PARTS.lines.length,
    problems: [{ kind: "unreadableRow", name: null, rowCount: 2 }],
  });
});

test("the first part of a step from the start of a file says that nothing of it is read by this reader", (): void => {
  const [first]: TranscriptSection[] = TWO_PARTS_FROM_THE_START;

  expect(first?.progress).toEqual({
    ...startOfFile(MAIN_FILE.path, WITHIN_A_TURN.fileId),
    readerVersion: READER_VERSION,
    runningTurn: null,
    readRows: 0,
    problems: [],
  });
});

test("a part is read only when it is asked for", (): void => {
  expect(LINES_READ_FOR_ONE_PART).toHaveLength(MOST_ROWS);
});

function linesOf(line: string, count: number): string[] {
  return Array.from({ length: count }, (): string => line);
}

function stepOfTwoParts(startOffset: number): AddedLines {
  const fillers: string[] = linesOf(LINE_WITHOUT_A_FACT, MOST_ROWS - 2);

  return aStep([rowLine(promptRow()), EMPTY_LINE, ...fillers, CALL], MAIN_FILE, startOffset);
}

/** Asks for the first part of a step only, and gives the numbers of the lines whose text was read for it. */
function linesReadForOnePart(step: AddedLines): number[] {
  const readLines: number[] = [];
  const lines: TranscriptLine[] = step.lines.map(({ text, offset }: TranscriptLine, index: number): TranscriptLine => ({
    offset,
    get text(): string {
      readLines.push(index);

      return text;
    },
  }));

  sectionsFrom({ ...step, lines }, null).next();

  return readLines;
}
