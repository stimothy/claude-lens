import { Mock, onTestFinished, vi } from "vitest";

import { disclosureOf } from "../disclosure";
import { AgentFile, HistoryUnavailableError, ReadingProgress, StoredProgress, TranscriptSection } from "../sessions";
import { savingService } from "../sessions/session-service.test-helper";
import { FollowingPace } from "../transcripts";
import { MadeUpTranscriptFiles } from "../transcripts/following/files/made-up-transcript-files.test-helper";
import { everythingIsDone, MadeUpClock } from "../transcripts/following/made-up-clock.test-helper";
import { IngestionService } from "./ingestion-service";
import { IngestionActivity } from "./status/ingestion-status";

/** The time of day that never changes. */
export const NOW = new Date("2026-01-15T10:00:00Z");

/** What a test puts in the place of a made-up part. */
export interface MadeUpParts {
  /** A folder that an earlier ingestion has read. */
  files?: MadeUpTranscriptFiles;
  /** What an earlier ingestion has saved. */
  history?: MadeUpHistory;
  /** Another pace than the usual one. */
  pace?: FollowingPace;
}

/** Keeps the history in memory and refuses what a test wants refused. */
export class MadeUpHistory {
  /** Every section that was saved, in order. */
  readonly sections: TranscriptSection[] = [];
  /** Every small file of an agent that was saved, in order. */
  readonly agentFiles: AgentFile[] = [];
  /** How far each file was read, by its ID. */
  readonly progress = new Map<string, ReadingProgress>();

  private readonly refusals = new Map<string, Error>();

  /** Lets every saving of a transcript fail from now on. */
  refuse(path: string, error: Error): void {
    this.refusals.set(path, error);
  }

  /** Lets a transcript be saved again. */
  allow(path: string): void {
    this.refusals.delete(path);
  }

  /**
   * Keeps a section and its progress.
   *
   * @throws the error that a test gave for the file.
   */
  save(section: TranscriptSection): void {
    const refusal: Error | undefined = this.refusals.get(section.progress.path);
    if (refusal !== undefined) {
      throw refusal;
    }
    this.sections.push(section);
    this.progress.set(section.progress.fileId, section.progress);
  }

  /** How many rows of a transcript were read by the end of each of its sections. */
  rowsSaved(path: string): number[] {
    return this.sections
      .filter(({ progress }: TranscriptSection): boolean => progress.path === path)
      .map(({ progress }: TranscriptSection): number => progress.readRows);
  }

  /** Keeps what the small files say. */
  saveAgentFiles(files: AgentFile[]): void {
    this.agentFiles.push(...files);
  }

  /** Finds the progress that was saved last. Which prompt started the running turn is not known here. */
  progressOf(fileId: string): StoredProgress | null {
    const progress: ReadingProgress | undefined = this.progress.get(fileId);

    return progress === undefined ? null : { ...progress, runningPrompt: null };
  }
}

/** An ingestion of made-up files into a made-up history. */
export class MadeUpIngestion {
  /** The folder that is read. */
  readonly files: MadeUpTranscriptFiles;
  /** Where the sections go. */
  readonly history: MadeUpHistory;
  /** Time that passes when a test says so. */
  readonly clock = new MadeUpClock();
  /** Tells the time of day. */
  readonly now: Mock<() => Date> = vi.fn((): Date => NOW);
  /** Hears which sessions changed. */
  readonly onSessionsChanged: Mock<(sessionIds: string[]) => void> = vi.fn();
  /** Hears that the status has changed. */
  readonly onStatusChanged: Mock<() => void> = vi.fn();
  /** The ingestion itself. */
  readonly service: IngestionService;
  private run: Promise<void> = Promise.resolve();
  private hasEnded = true;

  /** Connects the ingestion with made-up parts, and does not run it. */
  constructor({ files, history, pace }: MadeUpParts = {}) {
    this.files = files ?? new MadeUpTranscriptFiles();
    this.history = history ?? new MadeUpHistory();
    this.service = new IngestionService({
      history: savingService(this.history),
      files: this.files,
      clock: {
        after: (milliseconds: number, ring: () => void): (() => void) => this.clock.after(milliseconds, ring),
        giveWay: (): Promise<void> => this.clock.giveWay(),
        now: this.now,
      },
      discloseError: disclosureOf([HistoryUnavailableError]),
      onSessionsChanged: this.onSessionsChanged,
      onStatusChanged: this.onStatusChanged,
      pace,
    });
  }

  /** What the ingestion does now. */
  get activity(): IngestionActivity {
    return this.service.status().activity;
  }

  /** Runs the ingestion until the test ends, and waits until it can do nothing more. */
  async start(): Promise<void> {
    this.begin();
    onTestFinished((): Promise<void> => this.stop());
    await everythingIsDone();
  }

  /**
   * Runs an ingestion that something else stops.
   *
   * @throws if its run does not end.
   */
  async runToItsEnd(): Promise<void> {
    this.begin();
    await this.end();
  }

  /**
   * Stops the ingestion and waits until its run has ended.
   *
   * @throws if its run does not end.
   */
  async stop(): Promise<void> {
    this.service.stop();
    await this.end();
  }

  private begin(): void {
    this.hasEnded = false;
    this.run = this.service.run().finally((): void => {
      this.hasEnded = true;
    });
  }

  // Waiting for the run itself would take the whole time limit of the test when it does not end.
  private async end(): Promise<void> {
    await everythingIsDone();
    if (!this.hasEnded) {
      throw new Error("The run of the ingestion did not end.");
    }
    await this.run;
  }
}
