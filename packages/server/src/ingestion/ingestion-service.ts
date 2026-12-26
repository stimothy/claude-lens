import { ErrorDisclosure } from "../disclosure";
import { HistoryUnavailableError, ReadingProgress, SessionService, sessionsNamedIn } from "../sessions";
import {
  AddedLines,
  AgentFile,
  AgentFileReading,
  FollowerConnections,
  LastingProblem,
  readAgentFile,
  TranscriptFollower,
} from "../transcripts";
import { READER_VERSION } from "./reader-version";
import { ProgressMismatchError } from "./sections/progress-mismatch-error";
import { sectionsFrom } from "./sections/section";
import { failureFrom, IngestionFailure } from "./status/ingestion-failure";
import { FileSetAside, IngestionActivity, IngestionStatus, ListenerFailure } from "./status/ingestion-status";
import { problemsFrom, SmallFileProblem, SmallFileProblems } from "./status/small-file-problems";

const FIRST_PAUSE_IN_MILLISECONDS = 5000;
const LONGEST_PAUSE_IN_MILLISECONDS = 300_000;

/** What the start-up code connects the ingestion to. */
export interface IngestionConnections extends Pick<FollowerConnections, "clock" | "files" | "pace"> {
  /** Keeps what was read. */
  history: SessionService;
  /** Makes of an error what the status may show of it. */
  discloseError: ErrorDisclosure;
  /**
   * Hears which sessions changed: those that something was saved for, and those that have become incomplete or whole again,
   * which {@link IngestionService.incompleteSessions} tells.
   */
  onSessionsChanged: (sessionIds: string[]) => void;
  /** Hears each time that {@link IngestionService.status} tells something else than before. */
  onStatusChanged: () => void;
}

/** Reads the transcripts into the history as they grow. */
export class IngestionService {
  private readonly connections: IngestionConnections;
  /**
   * The transcripts that are set aside, by the ID of the file. It is the one thing about a transcript that is kept in
   * memory: the follower goes on in such a file without the history, so its lines would not fit the stored place.
   */
  private readonly filesSetAside = new Map<string, FileSetAside>();
  /** The sessions with rows that the follower cannot reach. */
  private hiddenSessions: ReadonlySet<string> = new Set();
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
    this.become({ name: "stopped" });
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
      transcriptsFolder: this.follower?.transcriptsFolder() ?? "present",
      followingProblems: this.follower?.problems() ?? [],
      smallFileProblems: this.smallFileProblems.soFar(),
      listenerFailure: this.listenerFailure,
    };
  }

  /**
   * Finds the sessions of which the history lacks rows that were written: a transcript of theirs is set aside, or cannot be
   * opened. It is told from memory, so after a start it is only complete once the reading has caught up.
   */
  incompleteSessions(): ReadonlySet<string> {
    return new Set([
      ...this.hiddenSessions,
      ...[...this.filesSetAside.values()].map(({ sessionId }: FileSetAside): string => sessionId),
    ]);
  }

  /** Runs a follower until it is stopped or something fails that is not the fault of a single row or file. */
  private async follow(): Promise<void> {
    const { files, clock, pace }: IngestionConnections = this.connections;
    const follower = new TranscriptFollower({
      files,
      clock,
      pace,
      positionOf: (fileId: string): ReadingProgress | null => this.progressOf(fileId),
      onLines: (added: AddedLines): Promise<void> => this.saveStep(added),
      onAgentFile: (agentFile: AgentFile): Promise<void> => {
        this.saveAgentFile(agentFile);

        return Promise.resolve();
      },
      onProblemsChanged: (): void => this.noteProblems(follower.problems()),
      onTranscriptsFolderChanged: (): void => this.tellOfStatus(),
      onCaughtUp: (): void => {
        this.nextPause = FIRST_PAUSE_IN_MILLISECONDS;
        if (this.activity.name !== "following") {
          this.become({ name: "following" });
        }
      },
    });
    this.beginAnewWith(follower);
    try {
      await follower.run();
    } catch (error: unknown) {
      this.become({ name: "paused", failure: this.failureFrom(error) });
    }
  }

  /** Forgets what the last follower has met, because the new one meets it again if it still holds. */
  private beginAnewWith(follower: TranscriptFollower): void {
    const incompleteBefore: ReadonlySet<string> = this.incompleteSessions();
    this.follower = follower;
    this.filesSetAside.clear();
    this.hiddenSessions = new Set();
    this.smallFileProblems = new SmallFileProblems();
    this.tellOfSessions([...incompleteBefore]);
    this.become({ name: "reading" });
  }

  private become(activity: IngestionActivity): void {
    this.activity = activity;
    this.tellOfStatus();
  }

  private noteProblems(problems: LastingProblem[]): void {
    const hiddenBefore: ReadonlySet<string> = this.hiddenSessions;
    this.hiddenSessions = new Set(
      problems.flatMap(({ sessionId, hidesTranscript }: LastingProblem): string[] =>
        hidesTranscript && sessionId !== null ? [sessionId] : [],
      ),
    );
    this.tellOfSessions([
      ...missingIn(this.hiddenSessions, hiddenBefore),
      ...missingIn(hiddenBefore, this.hiddenSessions),
    ]);
    this.tellOfStatus();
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
    const setAside: FileSetAside | undefined = this.filesSetAside.get(fileId);
    if (setAside !== undefined) {
      if (!added.fromStart) {
        return;
      }
      this.filesSetAside.delete(fileId);
      this.tellOfSessions([setAside.sessionId]);
      this.tellOfStatus();
    }

    try {
      await this.saveSections(added);
    } catch (error: unknown) {
      if (error instanceof HistoryUnavailableError || error instanceof ProgressMismatchError) {
        throw error;
      }
      this.filesSetAside.set(fileId, { ...added.file, failure: this.failureFrom(error) });
      this.tellOfSessions([added.file.sessionId]);
      this.tellOfStatus();
    }
  }

  private async saveSections(added: AddedLines): Promise<void> {
    const { history, clock }: IngestionConnections = this.connections;
    // The first section is made at once, so nothing can be saved between the look at the progress and the guard.
    for (const section of sectionsFrom(added, this.progressOf(added.position.fileId))) {
      if (this.isStopped) {
        return;
      }
      history.save(section);
      this.tellOfSessions(sessionsNamedIn(section));
      await clock.giveWay();
    }
  }

  /**
   * Saves what the small file of an agent says. When it cannot be read or is refused, only this one is lost, until it comes
   * again.
   *
   * @throws {@link HistoryUnavailableError}, which ends the follower.
   */
  private saveAgentFile({ file, content }: AgentFile): void {
    if (this.isStopped) {
      return;
    }
    const { sessionId, agentId }: AgentFile["file"] = file;
    try {
      const { unknownParts, ...reading }: AgentFileReading = readAgentFile(content);
      this.noteSmallFile(
        file,
        unknownParts.map((name: string): SmallFileProblem => ({ kind: "unknownPart", name })),
      );
      this.connections.history.saveAgentFiles([{ sessionId, agentId, ...reading }]);
    } catch (error: unknown) {
      if (error instanceof HistoryUnavailableError) {
        throw error;
      }
      this.noteSmallFile(file, problemsFrom(error));

      return;
    }

    this.tellOfSessions([sessionId]);
  }

  private noteSmallFile(file: AgentFile["file"], problems: SmallFileProblem[]): void {
    if (this.smallFileProblems.replace(file, problems)) {
      this.tellOfStatus();
    }
  }

  /**
   * Calls whoever listens for sessions. An error of theirs changes nothing here: what they hear of has already happened,
   * and the step that was just saved must not come again.
   */
  private tellOfSessions(sessionIds: string[]): void {
    if (sessionIds.length === 0) {
      return;
    }
    try {
      this.connections.onSessionsChanged(sessionIds);
    } catch (error: unknown) {
      this.noteListenerFailure(error);
      this.tellOfStatus();
    }
  }

  private tellOfStatus(): void {
    try {
      this.connections.onStatusChanged();
    } catch (error: unknown) {
      // This changes the status too, but whoever would hear of it has just failed.
      this.noteListenerFailure(error);
    }
  }

  private noteListenerFailure(error: unknown): void {
    this.listenerFailure = { failure: this.failureFrom(error), count: (this.listenerFailure?.count ?? 0) + 1 };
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
    return failureFrom(this.connections.discloseError(error), this.connections.clock.now());
  }
}

/** The IDs that one set has and the other does not. */
function missingIn(set: ReadonlySet<string>, other: ReadonlySet<string>): string[] {
  return [...other].filter((sessionId: string): boolean => !set.has(sessionId));
}
