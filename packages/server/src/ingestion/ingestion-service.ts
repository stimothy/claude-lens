import { HistoryUnavailableError, ReadingProgress, SessionService } from "../sessions";
import {
  AddedLines,
  AgentFile,
  AgentFileReading,
  Clock,
  FollowerConnections,
  FollowingProblem,
  readAgentFile,
  TranscriptFollower,
} from "../transcripts";
import { READER_VERSION } from "./reader-version";
import { sessionsNamedIn } from "./sections/named-sessions";
import { ProgressMismatchError } from "./sections/progress-mismatch-error";
import { sectionsFrom } from "./sections/section";
import { failureFrom, IngestionFailure } from "./status/ingestion-failure";
import { FileSetAside, IngestionActivity, IngestionStatus, ListenerFailure } from "./status/ingestion-status";
import { problemsFrom, SmallFileProblem, SmallFileProblems } from "./status/small-file-problems";

const FIRST_PAUSE_IN_MILLISECONDS = 5000;
const LONGEST_PAUSE_IN_MILLISECONDS = 300_000;

/** What the ingestion needs of time. */
export interface IngestionClock extends Clock {
  /** The time of day, for the failures that the status shows. */
  now(): Date;
}

/** What the start-up code connects the ingestion to. */
export interface IngestionConnections extends Pick<FollowerConnections, "files" | "pace"> {
  /** Keeps what was read. */
  history: SessionService;
  /** Tells the time. */
  clock: IngestionClock;
  /** Hears which sessions changed, each time that something was saved. */
  onSaved: (sessionIds: string[]) => void;
  /** Hears of a file or folder that cannot be followed. */
  onProblem: FollowerConnections["onProblem"];
}

/** Reads the transcripts into the history as they grow. */
export class IngestionService {
  private readonly connections: IngestionConnections;
  /**
   * The transcripts that are set aside, by the ID of the file. It is the one thing about a transcript that is kept in
   * memory: the follower goes on in such a file without the history, so its lines would not fit the stored place.
   */
  private readonly filesSetAside = new Map<string, FileSetAside>();
  private smallFileProblems = new SmallFileProblems();
  private listenerFailure: ListenerFailure | null = null;
  private follower: TranscriptFollower | null = null;
  private activity: IngestionActivity = { name: "stopped" };
  private nextPause: number = FIRST_PAUSE_IN_MILLISECONDS;
  private endPause: (() => void) | null = null;
  private isStopped = false;

  /** Connects the ingestion, which does nothing until it runs. */
  constructor(connections: IngestionConnections) {
    this.connections = connections;
  }

  /**
   * Follows the transcripts until {@link IngestionService.stop} is called. An ingestion runs once.
   *
   * A failure never ends it. After one that does not belong to a single row or file, it pauses and starts anew from what
   * the history holds.
   */
  async run(): Promise<void> {
    while (!this.isStopped) {
      await this.follow();
      await this.pauseUnlessStopped();
    }
    this.activity = { name: "stopped" };
  }

  /** Lets the section that is being saved end, and then ends the run. */
  stop(): void {
    this.isStopped = true;
    this.follower?.stop();
    this.endPause?.();
  }

  /** Tells how the reading goes. */
  status(): IngestionStatus {
    return {
      activity: this.activity,
      filesSetAside: [...this.filesSetAside.values()],
      smallFileProblems: this.smallFileProblems.soFar(),
      listenerFailure: this.listenerFailure,
    };
  }

  /** Runs a follower until it is stopped or something fails that is not the fault of a single row or file. */
  private async follow(): Promise<void> {
    const { files, clock, pace, onProblem }: IngestionConnections = this.connections;
    this.activity = { name: "reading" };
    this.filesSetAside.clear();
    this.smallFileProblems = new SmallFileProblems();
    this.follower = new TranscriptFollower({
      files,
      clock,
      pace,
      positionOf: (fileId: string): ReadingProgress | null => this.progressOf(fileId),
      onLines: (added: AddedLines): Promise<void> => this.saveStep(added),
      onAgentFile: (agentFile: AgentFile): Promise<void> => {
        this.saveAgentFile(agentFile);

        return Promise.resolve();
      },
      onProblem: (problem: FollowingProblem): void => this.tell((): void => onProblem(problem)),
      onCaughtUp: (): void => {
        this.activity = { name: "following" };
        this.nextPause = FIRST_PAUSE_IN_MILLISECONDS;
      },
    });
    try {
      await this.follower.run();
    } catch (error: unknown) {
      this.activity = { name: "paused", failure: this.failureFrom(error) };
    }
  }

  private pauseUnlessStopped(): Promise<void> {
    if (this.isStopped) {
      return Promise.resolve();
    }
    const milliseconds: number = this.nextPause;
    this.nextPause = Math.min(milliseconds * 2, LONGEST_PAUSE_IN_MILLISECONDS);

    return new Promise((resolve: () => void): void => {
      const cancel: () => void = this.connections.clock.after(milliseconds, resolve);
      this.endPause = (): void => {
        cancel();
        resolve();
      };
    });
  }

  /**
   * Saves the lines of a step, or passes them over when their file is set aside.
   *
   * @throws {@link HistoryUnavailableError} and {@link ProgressMismatchError}, which end the follower. The step then comes
   * again from the stored place.
   */
  private async saveStep(added: AddedLines): Promise<void> {
    const { fileId }: AddedLines["position"] = added.position;
    if (added.fromStart) {
      this.filesSetAside.delete(fileId);
    }
    if (this.filesSetAside.has(fileId)) {
      return;
    }

    try {
      await this.saveSections(added);
    } catch (error: unknown) {
      if (error instanceof HistoryUnavailableError || error instanceof ProgressMismatchError) {
        throw error;
      }
      this.filesSetAside.set(fileId, { ...added.file, failure: this.failureFrom(error) });
    }
  }

  private async saveSections(added: AddedLines): Promise<void> {
    const { history, clock, onSaved }: IngestionConnections = this.connections;
    // The first section is made at once, so nothing can be saved between the look at the progress and the guard.
    for (const section of sectionsFrom(added, this.progressOf(added.position.fileId))) {
      history.save(section);
      this.tell((): void => onSaved(sessionsNamedIn(section)));
      await clock.giveWay();
      if (this.isStopped) {
        return;
      }
    }
  }

  /**
   * Saves what the small file of an agent says. When it cannot be read or is refused, only this one is lost, until it comes
   * again.
   *
   * @throws {@link HistoryUnavailableError}, which ends the follower.
   */
  private saveAgentFile({ file, content }: AgentFile): void {
    const { sessionId, agentId }: AgentFile["file"] = file;
    try {
      const { unknownParts, ...reading }: AgentFileReading = readAgentFile(content);
      this.smallFileProblems.replace(
        file,
        unknownParts.map((name: string): SmallFileProblem => ({ kind: "unknownPart", name })),
      );
      if (agentId === null) {
        // The path of such a file always names its agent, which the type of a transcript cannot say.
        throw new TypeError("The small file of an agent names no agent.");
      }
      this.connections.history.saveAgentFiles([{ sessionId, agentId, ...reading }]);
    } catch (error: unknown) {
      if (error instanceof HistoryUnavailableError) {
        throw error;
      }
      this.smallFileProblems.replace(file, problemsFrom(error));

      return;
    }

    this.tell((): void => this.connections.onSaved([sessionId]));
  }

  /**
   * Calls whoever listens. An error of theirs changes nothing here: what they hear of has already happened, and the step
   * that was just saved must not come again.
   */
  private tell(listener: () => void): void {
    try {
      listener();
    } catch (error: unknown) {
      this.listenerFailure = { failure: this.failureFrom(error), count: (this.listenerFailure?.count ?? 0) + 1 };
    }
  }

  /**
   * Finds how far the history has read a file. A progress that cannot be understood counts as none: the file is then read
   * from its start, which loses nothing and replaces the progress.
   *
   * @throws {@link HistoryUnavailableError} if the history cannot be asked now.
   */
  private progressOf(fileId: string): ReadingProgress | null {
    try {
      return this.connections.history.resumeFrom(fileId, READER_VERSION);
    } catch (error: unknown) {
      if (error instanceof HistoryUnavailableError) {
        throw error;
      }

      return null;
    }
  }

  private failureFrom(error: unknown): IngestionFailure {
    return failureFrom(error, this.connections.clock.now());
  }
}
