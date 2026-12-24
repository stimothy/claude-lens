import { SQLOutputValue } from "node:sqlite";
import { expect, test } from "vitest";

import { ReadingProgress, SessionService, TranscriptSection } from "../../sessions";
import { contentsOf, emptyStore, Row, Store } from "../../sessions/history.test-helper";
import { aSection } from "../../sessions/transcript-section.test-helper";
import { AddedLines, startOfFile, TranscriptFile } from "../../transcripts";
import {
  AGENT_ID,
  agentPromptRow,
  apiErrorRow,
  attachmentRow,
  callRow,
  compactionRow,
  compactionSummaryRow,
  costTotalRow,
  customTitleRow,
  derivedFromRow,
  generatedTitleRow,
  MadeUpRow,
  mainAgentRow,
  promptRow,
  queuedMessageRow,
  recapRow,
  requestRow,
  rowLine,
  toolCallBlock,
  toolResultRow,
  turnDurationRow,
  worktreeRow,
  writtenByAgent,
} from "../../transcripts/rows/row-builders.test-helper";
import { READER_VERSION } from "../reader-version";
import { AGENT_FILE, aStep, aStoredProgress, MAIN_FILE } from "./made-up-step.test-helper";
import { sectionsFrom } from "./section";

const COPY_FILE: TranscriptFile = { path: "bakery/copy.jsonl", sessionId: "session-2", agentId: null };
const ROWS_OF_A_FULL_PART = 25_000;
const OLD_READING: Partial<ReadingProgress> = {
  readerVersion: READER_VERSION - 1,
  runningTurn: null,
  readRows: 7,
  problems: [],
};

const MAIN: Transcript = {
  file: MAIN_FILE,
  lines: linesOf([
    mainAgentRow(),
    // The row that stands first is not the earliest one, so the start of the session comes with a later line.
    at(30, attachmentRow()),
    at(1, promptRow()),
    { ...requestRow(), id: "request 1" },
    at(3, callRow({ message: { content: [] } })),
    at(4, callRow({ message: { content: [toolCallBlock({ name: "Agent" })] } })),
    at(5, toolResultRow({ toolUseResult: { agentId: AGENT_ID } })),
    generatedTitleRow({ aiTitle: "Rolls" }),
    at(6, queuedMessageRow()),
    at(7, turnDurationRow()),
    at(8, promptRow({ turnPosition: { turnIndex: 2, promptIndex: 2 } })),
    // The second prompt of the same turn belongs to it and takes nothing from the first.
    at(9, promptRow({ turnPosition: { turnIndex: 2, promptIndex: 2 } })),
    at(10, apiErrorRow()),
    at(11, compactionRow()),
    at(12, compactionSummaryRow()),
    derivedFromRow(),
    worktreeRow(),
    costTotalRow(),
    costTotalRow({ totalCostUSD: 2.5 }),
    at(13, callRow({ message: { id: "message 2" }, usage: { crust: "golden" } })),
    customTitleRow(),
    customTitleRow({ customTitle: "Bread" }),
    { type: "oven-state" },
    at(14, recapRow()),
  ]).concat("no row", ""),
};

const AGENT: Transcript = {
  file: AGENT_FILE,
  lines: linesOf([
    at(20, agentPromptRow()),
    at(21, writtenByAgent(callRow({ message: { id: "message of the agent" } }))),
    at(22, agentPromptRow({ origin: { kind: "coordinator" } })),
    { ...requestRow(), id: "request of the agent" },
    at(23, compactionSummaryRow({ isSidechain: true, agentId: AGENT_ID })),
    at(24, agentPromptRow({ origin: { kind: "task-notification" } })),
    at(25, writtenByAgent(callRow({ message: { id: "message 2 of the agent" } }))),
    { type: "oven-state" },
    at(26, agentPromptRow({ origin: { kind: "coordinator" } })),
    at(27, writtenByAgent(callRow({ message: { id: "message 3 of the agent" } }))),
  ]),
};

// The rows of another session that it begins with still name that one. In one of its own rows the agent is in doubt.
const COPY: Transcript = {
  file: COPY_FILE,
  lines: [
    ...linesOf([at(1, promptRow()), at(3, callRow({ message: { content: [] } }))]),
    ...linesOf([
      at(40, promptRow({ sessionId: "session-2" })),
      at(41, callRow({ row: { sessionId: "session-2" }, message: { id: "message 1 of the copy" } })),
      at(42, promptRow({ sessionId: "session-2", agentId: 7, turnPosition: { turnIndex: 2, promptIndex: 2 } })),
      at(43, callRow({ row: { sessionId: "session-2" }, message: { id: "message 2 of the copy" } })),
      at(44, callRow({ row: { sessionId: "session-2", agentId: 7 }, message: { id: "message in doubt" } })),
      at(45, promptRow({ sessionId: "session-2", turnPosition: { turnIndex: 3, promptIndex: 3 } })),
      at(46, callRow({ row: { sessionId: "session-2" }, message: { id: "message 3 of the copy" } })),
    ]),
  ],
};

const TRANSCRIPTS: Transcript[] = [MAIN, AGENT, COPY];

const STEP_OF_TWO_PARTS: AddedLines = aStep([...MAIN.lines, ...linesWithoutAFact(ROWS_OF_A_FULL_PART), ...COPY.lines]);
// What the history holds of a step after its first part, when the step begins at the start of the file.
const NOTHING_READ: ReadingProgress = {
  ...startOfFile(MAIN_FILE.path, STEP_OF_TWO_PARTS.position.fileId),
  readerVersion: READER_VERSION,
  runningTurn: null,
  readRows: 0,
  problems: [],
};
// Reading a full part takes seconds on a busy machine, so both readings are done here, where no test has a time limit yet.
const FIRST_READING: TranscriptSection[] = [...sectionsFrom(STEP_OF_TWO_PARTS, null)];
const READING_AFTER_THE_STOP: TranscriptSection[] = [...sectionsFrom(STEP_OF_TWO_PARTS, NOTHING_READ)];

type Value = SQLOutputValue | undefined;

interface Transcript {
  file: TranscriptFile;
  lines: string[];
}

test("a folder of transcripts reaches every table of the history", (): void => {
  const store: Store = emptyStore();

  readWhole(store, TRANSCRIPTS);

  const emptyTables: [string, Row[]][] = Object.entries(contentsOf(store.database)).filter(
    ([, rows]: [string, Row[]]): boolean => rows.length === 0,
  );
  expect(emptyTables).toEqual([]);
});

test.each<[string, (store: Store) => void]>([
  ["stops after every line", (store: Store): void => readLineByLine(store, TRANSCRIPTS)],
  [
    "stops after every line, with the files in another order",
    (store: Store): void => readLineByLine(store, [COPY, AGENT, MAIN]),
  ],
  ["takes the agent first", (store: Store): void => readWhole(store, [AGENT, MAIN, COPY])],
  ["takes the copy first", (store: Store): void => readWhole(store, [COPY, MAIN, AGENT])],
  ["takes the files in turns, line by line", (store: Store): void => readInTurns(store, TRANSCRIPTS)],
  [
    "comes twice",
    (store: Store): void => {
      readWhole(store, TRANSCRIPTS);
      readWhole(store, TRANSCRIPTS);
    },
  ],
])(
  "a reading that %s gives the same history as one that reads each file whole",
  (_case: string, read: (store: Store) => void): void => {
    const whole: Store = emptyStore();
    const other: Store = emptyStore();

    readWhole(whole, TRANSCRIPTS);
    read(other);

    expect(historyOf(other)).toEqual(historyOf(whole));
  },
);

test("a step that is stopped between its parts is read again as a whole, also when an older reader had read the file", (): void => {
  const [firstPart]: TranscriptSection[] = FIRST_READING;
  const { position }: AddedLines = STEP_OF_TWO_PARTS;
  const whole: Store = emptyStore();
  const stopped: Store = emptyStore();
  const service = new SessionService(stopped.repository);
  saveSections(new SessionService(whole.repository), FIRST_READING);

  service.save(
    aSection({ sessionId: MAIN_FILE.sessionId, progress: aStoredProgress({ ...position, ...OLD_READING }) }),
  );
  service.save(aSection(firstPart));
  const resumed: ReadingProgress | null = service.resumeFrom(position.fileId, READER_VERSION);
  saveSections(service, READING_AFTER_THE_STOP);

  expect(resumed).toEqual(NOTHING_READ);
  expect(historyOf(stopped)).toEqual(historyOf(whole));
});

function linesOf(rows: MadeUpRow[]): string[] {
  return rows.map(rowLine);
}

/** Gives a row an ID and a time of its own. */
function at(second: number, row: MadeUpRow): MadeUpRow {
  const timestamp: string = new Date(Date.UTC(2026, 0, 15, 10, 0, second)).toISOString();

  return { ...row, uuid: `row ${second}`, parentUuid: `row ${second - 1}`, timestamp };
}

function linesWithoutAFact(count: number): string[] {
  return Array.from({ length: count }, (): string => '{"type":"mode"}');
}

function readWhole(store: Store, transcripts: Transcript[]): void {
  for (const { file, lines } of transcripts) {
    saveStep(store, aStep(lines, file));
  }
}

function readLineByLine(store: Store, transcripts: Transcript[]): void {
  for (const { file, lines } of transcripts) {
    for (const step of stepsOfOneLine(file, lines)) {
      saveStep(store, step);
    }
  }
}

function readInTurns(store: Store, transcripts: Transcript[]): void {
  const steps: AddedLines[][] = transcripts.map(({ file, lines }: Transcript): AddedLines[] =>
    stepsOfOneLine(file, lines),
  );
  const mostSteps: number = Math.max(...steps.map((ofOneFile: AddedLines[]): number => ofOneFile.length));
  for (let index = 0; index < mostSteps; index += 1) {
    for (const step of steps.flatMap((ofOneFile: AddedLines[]): AddedLines[] => ofOneFile.slice(index, index + 1))) {
      saveStep(store, step);
    }
  }
}

function stepsOfOneLine(file: TranscriptFile, lines: string[]): AddedLines[] {
  const steps: AddedLines[] = [];
  let offset = 0;
  for (const line of lines) {
    const step: AddedLines = aStep([line], file, offset);
    offset = step.position.offset;
    steps.push(step);
  }

  return steps;
}

/** Saves a step as after a new start of the tool: nothing is known but what the history holds. */
function saveStep({ repository }: Store, step: AddedLines): void {
  const service = new SessionService(repository);
  saveSections(service, sectionsFrom(step, service.resumeFrom(step.position.fileId, READER_VERSION)));
}

function saveSections(service: SessionService, sections: Iterable<TranscriptSection>): void {
  for (const section of sections) {
    service.save(section);
  }
}

/** Reads every table with the IDs of Claude Code in place of the keys, which depend on what was saved first. */
function historyOf({ database }: Store): Record<string, string[]> {
  const tables: Record<string, Row[]> = contentsOf(database);
  const sessions: Map<Value, Value> = namesOf(tables.session, "claude_session_id");
  const agents: Map<Value, Value> = new Map(
    tables.agent?.map(({ id, session_id: sessionKey, claude_agent_id: agentId }: Row): [Value, Value] => [
      id,
      JSON.stringify([sessions.get(sessionKey), agentId]),
    ]),
  );
  const names: Record<string, Map<Value, Value>> = {
    session_id: sessions,
    agent_id: agents,
    running_turn_agent_id: agents,
    api_call_id: namesOf(tables.api_call, "message_id"),
  };

  return Object.fromEntries(
    Object.entries(tables).map(([table, rows]: [string, Row[]]): [string, string[]] => [
      table,
      rows.map((row: Row): string => withNames(row, names)).sort(),
    ]),
  );
}

function namesOf(rows: Row[] | undefined, column: string): Map<Value, Value> {
  return new Map(rows?.map((row: Row): [Value, Value] => [row.id, row[column]]));
}

function withNames(row: Row, names: Record<string, Map<Value, Value>>): string {
  return JSON.stringify(
    Object.entries({ ...row, id: null }).map(([column, value]: [string, SQLOutputValue]): [string, Value] => [
      column,
      value === null ? null : (names[column]?.get(value) ?? value),
    ]),
  );
}
