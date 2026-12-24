import { AddedLines, ByteRange, linesAfter, LineStep, LONGEST_LINE, rangeAfter, STEP_LENGTH } from "./added-lines";
import { Alarm } from "./alarm";
import { Clock } from "./clock";
import { FollowingProblem, ProblemReason } from "./files/following-problem";
import {
  FilePart,
  FileState,
  FileWatch,
  ListedFile,
  TranscriptFiles,
  TranscriptListing,
} from "./files/transcript-files";
import { AgentTranscriptFile, FollowedFile } from "./files/transcript-path";
import { UnfollowedPathError } from "./files/unfollowed-path-error";
import { UnreadablePathError } from "./files/unreadable-path-error";
import { ReadPosition, startOfFile } from "./read-position";

/** How often and how soon the follower looks, unless the start-up code says otherwise. */
export const DEFAULT_PACE: FollowingPace = {
  pauseBetweenSweepsInMilliseconds: 30_000,
  gatheringTimeInMilliseconds: 100,
};

/** The longest file about an agent that is handed on, in bytes. */
export const LONGEST_AGENT_FILE: number = 1024 * 1024;

// A step never reads more than the longest line and its line break.
const LONGEST_STEP: number = LONGEST_LINE + 1;
// A hint about something unknown, such as a new file or a folder, asks for a new list. All hints within this time ask for
// one list.
const PAUSE_BEFORE_LISTING_IN_MILLISECONDS = 1000;
const ALL_PROJECTS = ".";

/** How often and how soon the follower looks. */
export interface FollowingPace {
  /** The time from the end of one sweep to the start of the next, which finds what the events have missed. */
  pauseBetweenSweepsInMilliseconds: number;
  /** The time in which events are gathered before their files are read, so that several additions become one step. */
  gatheringTimeInMilliseconds: number;
}

/** The small file that describes an agent, as Claude Code wrote it. */
export interface AgentFile {
  /** The transcript of the agent. It may not exist yet. */
  file: AgentTranscriptFile;
  /** All that the file holds. It may be incomplete, and is then handed on again when the rest is there. */
  content: string;
}

/** What the start-up code connects the follower to. */
export interface FollowerConnections {
  /** Reaches the files. */
  files: TranscriptFiles;
  /** Tells the time. */
  clock: Clock;
  /** How often and how soon to look, which is {@link DEFAULT_PACE} if it is left out. */
  pace?: FollowingPace;
  /**
   * Finds the last position that was kept under a `fileId`, or `null` for a file that is to be read from its start. It
   * has to know every position that `onLines` was given, because a file that was moved is found again through it.
   */
  positionOf: (fileId: string) => ReadPosition | null;
  /**
   * Takes new lines. Reading goes on when the promise is fulfilled, so the lines and their position have to be kept by
   * then, best together. The same lines can come again, such as after a crash.
   */
  onLines: (added: AddedLines) => Promise<void>;
  /** Takes the file about an agent when it is new or has changed, and again after a restart. */
  onAgentFile: (agentFile: AgentFile) => Promise<void>;
  /** Hears of a problem when it begins, and not again while it lasts. */
  onProblem: (problem: FollowingProblem) => void;
  /**
   * Hears each time that nothing that was found is waiting to be read any more, first after the files that were there at
   * the start. A file that could not be read was reported, and comes again with a later look.
   */
  onCaughtUp?: () => void;
}

/** What the follower remembers of one file while it runs. */
interface FileProgress {
  file: FollowedFile;
  fileId: string;
  /** How the file was when it was last read, or `null` if it has to be read in any case. */
  seen: FileState | null;
  /** The problem that was last reported and still lasts. */
  problem: string | null;
  /** How far the transcript is read, or `null` as long as only the caller knows. */
  position: ReadPosition | null;
  /** How many new bytes the next step reads. */
  stepLength: number;
}

/**
 * Follows the transcripts of all sessions as they grow and hands on each complete line once it is there.
 *
 * It takes one small step at a time and gives way after each, so that the process keeps answering. The order in which the
 * files are read is no promise.
 */
export class TranscriptFollower {
  private readonly files: TranscriptFiles;
  private readonly clock: Clock;
  private readonly connections: FollowerConnections;
  private readonly gathering: Alarm;
  private readonly listing: Alarm;
  private readonly sweep: Alarm;

  private progress = new Map<string, FileProgress>();
  /** The files that events named and whose gathering time still runs. */
  private readonly hinted = new Set<string>();
  /** The files whose turn comes first: those that events named, and those with more to read. */
  private readonly next = new Set<string>();
  /** The other files that the last list showed to be new or changed. */
  private backlog: string[] = [];
  private lastingProblems = new Set<string>();

  private runningWatch: FileWatch | null = null;
  private watchFailure: UnreadablePathError | null = null;
  private watchProblem: FollowingProblem | null = null;

  private isListingDue = true;
  private isStopped = false;
  private wakeUp: (() => void) | null = null;

  /** Connects the follower, which does nothing until it runs. */
  constructor(connections: FollowerConnections) {
    const pace: FollowingPace = connections.pace ?? DEFAULT_PACE;
    this.connections = connections;
    this.files = connections.files;
    this.clock = connections.clock;
    this.gathering = new Alarm(this.clock, pace.gatheringTimeInMilliseconds, (): void => this.endGathering());
    this.listing = new Alarm(this.clock, PAUSE_BEFORE_LISTING_IN_MILLISECONDS, (): void => this.askForList());
    this.sweep = new Alarm(this.clock, pace.pauseBetweenSweepsInMilliseconds, (): void => this.askForList());
  }

  /**
   * Follows the files until {@link TranscriptFollower.stop} is called, and calls nobody back after it has ended. A
   * follower runs once.
   *
   * A problem with a file is reported and does not end it. An error of a function that it calls back does, and is passed
   * on, because the lines could then be lost.
   */
  async run(): Promise<void> {
    try {
      while (!this.isStopped) {
        await this.work();
      }
    } finally {
      this.gathering.cancel();
      this.listing.cancel();
      this.sweep.cancel();
      this.runningWatch?.close();
    }
  }

  /** Lets the step that is under way end, and then ends the run. */
  stop(): void {
    this.isStopped = true;
    this.wake();
  }

  private async work(): Promise<void> {
    if (this.watchFailure !== null) {
      this.endFailedWatch(this.watchFailure);
    }
    if (this.isListingDue) {
      await this.list();

      return;
    }

    const path: string | null = this.takeNext();
    if (path === null) {
      this.connections.onCaughtUp?.();
      this.sweep.set();
      await this.sleepUnlessStopped();

      return;
    }

    await this.look(path);
    await this.clock.giveWay();
  }

  private sleepUnlessStopped(): Promise<void> {
    // Whoever heard of a problem a moment ago may have stopped the follower, and nothing would wake it any more.
    if (this.isStopped) {
      return Promise.resolve();
    }

    return new Promise((resolve: () => void): void => {
      this.wakeUp = resolve;
    });
  }

  private wake(): void {
    this.wakeUp?.();
    this.wakeUp = null;
  }

  private hear(path: string | null): void {
    // A hint shows that the watch works, so the next failure is news again.
    this.watchProblem = null;
    if (path !== null && this.progress.has(path)) {
      this.hinted.add(path);
      this.gathering.set();
    } else {
      this.listing.set();
    }
  }

  private endGathering(): void {
    for (const path of this.hinted) {
      this.next.add(path);
    }
    this.hinted.clear();
    this.wake();
  }

  private askForList(): void {
    this.isListingDue = true;
    this.wake();
  }

  private takeNext(): string | null {
    for (const path of this.next) {
      this.next.delete(path);

      return path;
    }

    return this.backlog.shift() ?? null;
  }

  private startWatch(): void {
    let watch: FileWatch | null;
    // Only the start of the watch belongs in here. An error of the caller would otherwise pass for a refusal.
    try {
      watch = this.files.watch(
        (path: string | null): void => this.hear(path),
        (error: UnreadablePathError): void => {
          this.watchFailure = error;
          this.wake();
        },
      );
    } catch (error: unknown) {
      this.endFailedWatch(refusalFrom(error));

      return;
    }

    this.runningWatch = watch;
    if (watch === null) {
      this.reportUnwatched(null);
    }
  }

  private endFailedWatch(error: UnreadablePathError): void {
    this.runningWatch?.close();
    this.runningWatch = null;
    this.watchFailure = null;
    this.reportUnwatched(error.code);
  }

  private reportUnwatched(code: string | null): void {
    if (this.watchProblem?.code !== code) {
      this.watchProblem = { path: ALL_PROJECTS, reason: "notWatched", code };
      this.connections.onProblem(this.watchProblem);
    }
  }

  private async list(): Promise<void> {
    this.isListingDue = false;
    // A hint that comes from here on may be about something that the list has already passed, so it asks for another one.
    this.listing.cancel();
    this.sweep.cancel();
    if (this.runningWatch === null) {
      this.startWatch();
    }

    const listing: TranscriptListing = await this.files.list();
    this.reportNew(listing.problems);

    const progress = new Map<string, FileProgress>();
    for (const listed of listing.files) {
      progress.set(listed.file.path, this.progressOf(listed));
    }
    this.progress = progress;
    this.backlog = listing.files
      .filter((listed: ListedFile): boolean => hasChanged(listed.state, progress.get(listed.file.path)?.seen ?? null))
      .sort(byLastChange)
      .map((listed: ListedFile): string => listed.file.path);
  }

  private progressOf({ file, state }: ListedFile): FileProgress {
    const known: FileProgress | undefined = this.progress.get(file.path);
    if (known?.fileId === state.fileId) {
      return known;
    }

    return { file, fileId: state.fileId, seen: null, problem: null, position: null, stepLength: STEP_LENGTH };
  }

  private reportNew(problems: FollowingProblem[]): void {
    for (const problem of problems) {
      this.reportUnlessLasting(problem);
    }
    this.lastingProblems = new Set(problems.map(keyOf));
  }

  private reportUnlessLasting(problem: FollowingProblem): void {
    const key: string = keyOf(problem);
    if (!this.lastingProblems.has(key)) {
      this.lastingProblems.add(key);
      this.connections.onProblem(problem);
    }
  }

  private async look(path: string): Promise<void> {
    const progress: FileProgress | undefined = this.progress.get(path);
    if (progress === undefined) {
      // The file is gone since its turn was asked for.
      return;
    }

    if (progress.file.kind === "agentFile") {
      await this.lookAtAgentFile(progress, progress.file.transcript);
    } else {
      await this.lookAtTranscript(progress);
    }
  }

  private async lookAtAgentFile(progress: FileProgress, transcript: AgentTranscriptFile): Promise<void> {
    const seen: FileState | null = progress.seen;
    const part: FilePart | null = await this.read(progress, 0, LONGEST_AGENT_FILE);
    if (part === null || !hasChanged(part.state, seen)) {
      return;
    }
    if (part.state.size > LONGEST_AGENT_FILE) {
      this.reportOnce(progress, "agentFileTooLong", null);

      return;
    }

    progress.problem = null;
    await this.connections.onAgentFile({ file: transcript, content: part.bytes.toString("utf8") });
  }

  private async lookAtTranscript(progress: FileProgress): Promise<void> {
    const { path, transcript }: FollowedFile = progress.file;
    const position: ReadPosition =
      progress.position ?? this.connections.positionOf(progress.fileId) ?? startOfFile(path, progress.fileId);
    const { from, length }: ByteRange = rangeAfter(position, progress.stepLength);
    const part: FilePart | null = await this.read(progress, from, length);
    if (part === null) {
      return;
    }

    progress.problem = null;
    const step: LineStep = linesAfter(position, part, transcript);
    switch (step.outcome) {
      case "nothing":
        break;
      case "longerLine":
        if (progress.stepLength < LONGEST_STEP) {
          progress.stepLength = Math.min(progress.stepLength * 2, LONGEST_STEP);
          this.next.add(path);
        }
        break;
      case "replaced":
        progress.position = startOfFile(path, progress.fileId);
        this.next.add(path);
        break;
      case "added":
        if (step.lineTooLong) {
          this.connections.onProblem({ path, reason: "lineTooLong", code: null });
        }
        await this.connections.onLines(step.added);
        progress.position = step.added.position;
        progress.stepLength = STEP_LENGTH;
        if (step.more) {
          this.next.add(path);
        }
        break;
    }
  }

  /** Reads a part of a file, or gives `null` if the file cannot be read now or is no longer the one that was listed. */
  private async read(progress: FileProgress, from: number, length: number): Promise<FilePart | null> {
    let part: FilePart | null;
    try {
      part = await this.files.read(progress.file.path, from, length);
    } catch (error: unknown) {
      // The next sweep tries again, also when the file does not change.
      progress.seen = null;
      if (error instanceof UnfollowedPathError) {
        // The next list meets a link too, and must not report it again.
        this.reportUnlessLasting({ path: error.path, reason: error.reason, code: null });
        this.listing.set();
      } else {
        this.reportOnce(progress, "unreadableFile", refusalFrom(error).code);
      }

      return null;
    }
    if (part?.state.fileId !== progress.fileId) {
      // The file was removed, moved or replaced after it was listed. The next list shows what is there now. It may be this
      // file again, with a part that is still unread.
      progress.seen = null;
      this.listing.set();

      return null;
    }

    progress.seen = part.state;

    return part;
  }

  private reportOnce(progress: FileProgress, reason: ProblemReason, code: string | null): void {
    const problem: string = JSON.stringify([reason, code]);
    if (progress.problem !== problem) {
      progress.problem = problem;
      this.connections.onProblem({ path: progress.file.path, reason, code });
    }
  }
}

function keyOf({ path, reason, code }: FollowingProblem): string {
  return JSON.stringify([path, reason, code]);
}

function hasChanged(state: FileState, seen: FileState | null): boolean {
  return seen === null || state.size !== seen.size || state.modifiedAt !== seen.modifiedAt;
}

function byLastChange(one: ListedFile, other: ListedFile): number {
  return Number(other.state.modifiedAt - one.state.modifiedAt);
}

/**
 * Tells a refusal of the operating system from any other error.
 *
 * @throws the error itself if it is another one.
 */
function refusalFrom(error: unknown): UnreadablePathError {
  if (error instanceof UnreadablePathError) {
    return error;
  }

  throw error;
}
