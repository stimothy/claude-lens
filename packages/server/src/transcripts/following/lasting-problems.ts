import { FollowingProblem, ProblemReason } from "./files/following-problem";
import { followedFileAt, sessionAt } from "./files/transcript-path";

// What keeps the rows behind a path from being read. A file in another place is no transcript, and a pipe in the place of
// one is a problem only until the next list.
const OBSTACLES: ReadonlySet<ProblemReason> = new Set(["unreadableFolder", "unreadableFile", "symbolicLink"]);

/** A problem that holds now, with what whoever shows it needs to know. */
export interface LastingProblem extends FollowingProblem {
  /** The session that the file or folder belongs to, or `null` when its path does not say it. */
  sessionId: string | null;
  /** Whether rows of the session are missing because of it, and not only what is said about an agent. */
  hidesTranscript: boolean;
  /** When the problem was first met. */
  since: Date;
}

/** Remembers the problems that hold and since when each of them does. */
export class LastingProblems {
  private readonly now: () => Date;
  private held = new Map<string, LastingProblem>();

  /** Takes what tells the time of day. */
  constructor(now: () => Date) {
    this.now = now;
  }

  /** The problems that hold now, in no particular order. */
  all(): LastingProblem[] {
    return [...this.held.values()];
  }

  /** Takes every problem that holds now, in place of the earlier ones, and tells whether that changes anything. */
  replace(problems: readonly FollowingProblem[]): boolean {
    const before: ReadonlyMap<string, LastingProblem> = this.held;
    this.held = new Map(
      problems.map((problem: FollowingProblem): [string, LastingProblem] => {
        const key: string = keyOf(problem);

        return [key, before.get(key) ?? this.lastingFrom(problem)];
      }),
    );

    return this.held.size !== before.size || [...this.held.keys()].some((key: string): boolean => !before.has(key));
  }

  /** Takes one more problem, which may already hold, and tells whether that changes anything. */
  add(problem: FollowingProblem): boolean {
    const key: string = keyOf(problem);
    if (this.held.has(key)) {
      return false;
    }
    this.held.set(key, this.lastingFrom(problem));

    return true;
  }

  /** Forgets a problem that no longer holds, and tells whether that changes anything. */
  remove(problem: FollowingProblem): boolean {
    return this.held.delete(keyOf(problem));
  }

  private lastingFrom(problem: FollowingProblem): LastingProblem {
    const sessionId: string | null = sessionAt(problem.path);

    return {
      ...problem,
      sessionId,
      hidesTranscript: sessionId !== null && hidesTranscript(problem),
      since: this.now(),
    };
  }
}

function hidesTranscript({ path, reason }: FollowingProblem): boolean {
  return OBSTACLES.has(reason) && followedFileAt(path)?.kind !== "agentFile";
}

function keyOf({ path, reason, code }: FollowingProblem): string {
  return JSON.stringify([path, reason, code]);
}
