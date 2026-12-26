import { StoredProgress, TranscriptSection } from "../../sessions";
import { AddedLines, startOfFile } from "../../transcripts";
import { READER_VERSION } from "../reader-version";
import { ProblemCounts } from "./problem-counts";
import { ProgressMismatchError } from "./progress-mismatch-error";
import { SectionPart } from "./section-part";
import { Turns } from "./turns";

/**
 * Turns the lines of one step into what the history saves of them: one section, or several when the step holds more than
 * a section should.
 *
 * Each section is made only when it is asked for, so its caller can save it and give way before the next one is read. Only
 * the last one moves the progress of the file on. After a crash between two of them the whole step comes again, which
 * loses nothing and counts nothing twice.
 *
 * @param stored - How far the history has read the file by its own account. It does not count when the lines are the first
 * ones of the file, because they then replace what was read before.
 * @throws {@link ProgressMismatchError} when the first section is asked for, if the lines do not go on where the history
 * stands.
 */
export function* sectionsFrom(
  { file, startOffset, fromStart, lines, position }: AddedLines,
  stored: StoredProgress | null,
): Generator<TranscriptSection, void> {
  const { path, fileId }: AddedLines["position"] = position;
  const start: StoredProgress = {
    ...startOfFile(path, fileId),
    readerVersion: READER_VERSION,
    runningTurn: null,
    runningPrompt: null,
    readRows: 0,
    problems: [],
  };
  // The file may have moved since the progress was stored, and another one may be at its old path by now.
  const { runningPrompt, ...before }: StoredProgress = fromStart || stored === null ? start : { ...stored, path };
  if (before.offset !== startOffset) {
    throw new ProgressMismatchError(before.offset, startOffset);
  }

  const turns = new Turns(file, before.runningTurn, runningPrompt);
  const problems = new ProblemCounts(before.problems);
  const passesOverNewLine: boolean = position.insideSkippedLine && !before.insideSkippedLine;
  if (passesOverNewLine) {
    problems.countLineTooLong();
  }

  let part = new SectionPart(file, turns, problems);
  for (const line of lines) {
    if (part.isFull) {
      yield part.sectionWith(before);
      part = new SectionPart(file, turns, problems);
    }
    part.read(line);
  }

  yield part.sectionWith({
    ...position,
    readerVersion: READER_VERSION,
    runningTurn: turns.running,
    readRows: before.readRows + lines.length + Number(passesOverNewLine),
    problems: problems.soFar(),
  });
}
