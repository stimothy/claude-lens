import { classOf } from "../../disclosure";
import { TranscriptFile, UnreadableAgentFileError } from "../../transcripts";

/** Something that kept the small file of an agent from being understood or saved. */
export interface SmallFileProblem {
  /**
   * What the name says.
   *
   * - `unknownPart`: a field of a file that was read is unknown, or a known one is missing or held back.
   * - `unreadableFile`: the file could not be read because of this field, or without a name, because it is no JSON object.
   * - `unsavedFile`: the file was read and could not be saved. The name is the class of the error.
   */
  kind: "unknownPart" | "unreadableFile" | "unsavedFile";
  /** The name of the field or of the class of the error, or `null` when there is none. */
  name: string | null;
}

/** The same problem in all the small files that have it. */
export interface CountedSmallFileProblem extends SmallFileProblem {
  /** In how many files it was met. */
  fileCount: number;
}

/**
 * Knows what was not understood in the small files of agents, each by its latest reading.
 *
 * It keeps this in memory only, because every small file comes again whenever the reading starts.
 */
export class SmallFileProblems {
  private readonly problemsOfFiles = new Map<string, Map<string, SmallFileProblem>>();

  /**
   * Takes what the latest reading of a file met, in place of what an earlier one did, and tells whether that is something
   * else.
   */
  replace({ sessionId, agentId }: TranscriptFile, problems: readonly SmallFileProblem[]): boolean {
    // The path would not do, because a file that is moved comes again under another one.
    const file: string = JSON.stringify([sessionId, agentId]);
    const before: ReadonlyMap<string, SmallFileProblem> = this.problemsOfFiles.get(file) ?? new Map<string, never>();
    const now = new Map(
      problems.map((problem: SmallFileProblem): [string, SmallFileProblem] => [keyOf(problem), problem]),
    );
    this.problemsOfFiles.set(file, now);

    return now.size !== before.size || [...now.keys()].some((key: string): boolean => !before.has(key));
  }

  /** Each problem with the number of files that have it now. */
  soFar(): CountedSmallFileProblem[] {
    const counted = new Map<string, CountedSmallFileProblem>();
    for (const ofOneFile of this.problemsOfFiles.values()) {
      for (const [key, problem] of ofOneFile) {
        counted.set(key, { ...problem, fileCount: (counted.get(key)?.fileCount ?? 0) + 1 });
      }
    }

    return [...counted.values()];
  }
}

/** Tells what an error means for the small file that it came from, with nothing of what the file says. */
export function problemsFrom(error: unknown): SmallFileProblem[] {
  if (!(error instanceof UnreadableAgentFileError)) {
    return [{ kind: "unsavedFile", name: classOf(error) }];
  }

  return error.fields.length === 0
    ? [{ kind: "unreadableFile", name: null }]
    : error.fields.map((name: string): SmallFileProblem => ({ kind: "unreadableFile", name }));
}

function keyOf({ kind, name }: SmallFileProblem): string {
  return JSON.stringify([kind, name]);
}
