import { ReadingProblem } from "../../sessions";

// Every saving writes all problems of a file again, so a file in which each row has another one would slow them all down.
const MOST_NAMES = 250;

// The names of the reader consist of short names, "[]", "<withheld>" and "<synthetic>", joined by "." and "/". No short name
// has an angle bracket, so none of them can be one of these two.
const OTHER_NAMES = "<others>";
const LINE_TOO_LONG = "<tooLong>";

/** Adds up what was not understood in a transcript, from its start on. */
export class ProblemCounts {
  private readonly problems = new Map<string, ReadingProblem>();
  private nameCount = 0;

  /** Goes on from the problems of the rows that were read before. */
  constructor(earlier: readonly ReadingProblem[]) {
    for (const problem of earlier) {
      this.problemOf(problem.kind, problem.name).rowCount += problem.rowCount;
    }
  }

  /** Counts a row of an unknown kind, or one that could not be read and may not even say its kind. */
  countRow(kind: "unknownRow" | "unreadableRow", rowType: string | null): void {
    this.problemOf(kind, rowType).rowCount += 1;
  }

  /** Counts a row with unknown parts, once for each part, however often the row names it. */
  countUnknownParts(parts: readonly string[]): void {
    const met = new Set<ReadingProblem>(
      parts.map((part: string): ReadingProblem => this.problemOf("unknownPart", part)),
    );
    for (const problem of met) {
      problem.rowCount += 1;
    }
  }

  /** Counts a line that was passed over because it is too long, so that nobody knows what it said. */
  countLineTooLong(): void {
    this.countRow("unreadableRow", LINE_TOO_LONG);
  }

  /** All problems so far, for the progress of the file. */
  soFar(): ReadingProblem[] {
    return [...this.problems.values()].map((problem: ReadingProblem): ReadingProblem => ({ ...problem }));
  }

  private problemOf(kind: ReadingProblem["kind"], name: string | null): ReadingProblem {
    const known: ReadingProblem | undefined = this.problems.get(keyOf(kind, name));
    if (known !== undefined) {
      return known;
    }

    const isReserved: boolean = name === OTHER_NAMES || name === LINE_TOO_LONG;
    if (!isReserved && this.nameCount === MOST_NAMES) {
      return this.problemOf(kind, OTHER_NAMES);
    }
    this.nameCount += isReserved ? 0 : 1;
    const problem: ReadingProblem = { kind, name, rowCount: 0 };
    this.problems.set(keyOf(kind, name), problem);

    return problem;
  }
}

function keyOf(kind: ReadingProblem["kind"], name: string | null): string {
  return JSON.stringify([kind, name]);
}
