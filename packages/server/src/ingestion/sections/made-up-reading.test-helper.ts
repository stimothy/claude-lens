import { SessionService, TranscriptSection } from "../../sessions";
import { Store } from "../../sessions/history.test-helper";
import { savingService } from "../../sessions/session-service.test-helper";
import { AddedLines, TranscriptFile } from "../../transcripts";
import { MadeUpRow, rowLine } from "../../transcripts/rows/row-builders.test-helper";
import { READER_VERSION } from "../reader-version";
import { aStep } from "./made-up-step.test-helper";
import { sectionsFrom } from "./section";

/** A made-up transcript, as a test hands it to the reading. */
export interface Transcript {
  /** Whose transcript it is and where it lies. */
  file: TranscriptFile;
  /** What it holds. */
  lines: string[];
}

/** Writes rows as the lines of a transcript. */
export function linesOf(rows: MadeUpRow[]): string[] {
  return rows.map(rowLine);
}

/** Reads transcripts into the history, one after the other and each in one go. */
export function readWhole(store: Store, transcripts: Transcript[]): void {
  for (const { file, lines } of transcripts) {
    saveStep(store, aStep(lines, file));
  }
}

/** Reads transcripts one after the other, with a stop after every line. */
export function readLineByLine(store: Store, transcripts: Transcript[]): void {
  for (const { file, lines } of transcripts) {
    for (const step of stepsOfOneLine(file, lines)) {
      saveStep(store, step);
    }
  }
}

/** Reads one line of each transcript, then the next line of each, and so on. */
export function readInTurns(store: Store, transcripts: Transcript[]): void {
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

/** Reads the first lines of a transcript, then other transcripts as a whole, and then the rest of the first one. */
export function readAroundOthers(
  store: Store,
  { file, lines }: Transcript,
  firstLines: number,
  others: Transcript[],
): void {
  const start: AddedLines = aStep(lines.slice(0, firstLines), file);
  saveStep(store, start);
  readWhole(store, others);
  saveStep(store, aStep(lines.slice(firstLines), file, start.position.offset));
}

/** Saves sections in their order. */
export function saveSections(service: SessionService, sections: Iterable<TranscriptSection>): void {
  for (const section of sections) {
    service.save(section);
  }
}

/** Makes a function that works out something about made-up files once and remembers it for the same list of files. */
export function workedOutOnce<Result>(workOut: (files: Transcript[]) => Result): (files: Transcript[]) => Result {
  const known = new Map<Transcript[], Result>();

  return (files: Transcript[]): Result => {
    const result: Result = known.get(files) ?? workOut(files);
    known.set(files, result);

    return result;
  };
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
  const service: SessionService = savingService(repository);
  saveSections(service, sectionsFrom(step, service.resumeFrom(step.position.fileId, READER_VERSION)));
}
