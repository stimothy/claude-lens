import { ErrorReport } from "../disclosure";
import { RunningSessions, RunningSessionsReading } from "../sessions";
import { Clock } from "../transcripts";

const PAUSE_IN_MILLISECONDS = 5000;

/** What the watch is connected to. */
export interface RunningWatchConnections {
  /** Tells which sessions run now. */
  running: RunningSessions;
  /** Tells when to look again. */
  clock: Pick<Clock, "after">;
  /** Hears at a look that a page may have been told something else than what holds now. */
  onChange: () => void;
  /** Hears of a mistake in the code that looks, but only of the first of several in a row. The looks go on. */
  report: ErrorReport;
}

/**
 * Looks every five seconds which sessions run, because no transcript changes when one starts or ends.
 *
 * It also answers the routes, for which it reads anew each time. What it says to them can hold for less than the time
 * between two looks, and then no look would find it changed. So it notes when an answer differs from the last look, and
 * the next look tells the pages to ask again.
 */
export class RunningWatch implements RunningSessions {
  private readonly connections: RunningWatchConnections;
  /** The looks one after the other, so that an older answer never comes after a newer one. */
  private looks: Promise<void> = Promise.resolve();
  private lastAnswer: string | null = null;
  /** Whether a page may know something else than the last look has found. */
  private isInDoubt = false;
  private hasFailed = false;
  private cancelNextLook: (() => void) | null = null;
  private isOn = false;

  /** Connects the watch, which does not look until it is asked to. */
  constructor(connections: RunningWatchConnections) {
    this.connections = connections;
  }

  /** Reads which sessions run now, and tells nobody of it. */
  async now(): Promise<RunningSessionsReading> {
    const reading: RunningSessionsReading = await this.connections.running.now();
    if (this.isOn && this.lastAnswer !== null && this.lastAnswer !== textOf(reading)) {
      this.isInDoubt = true;
    }

    return reading;
  }

  /** Looks now, and every five seconds from then on. The promise is fulfilled after the look, and never fails. */
  look(): Promise<void> {
    this.isOn = true;
    this.looks = this.looks.then((): Promise<void> => this.lookOnce());

    return this.looks;
  }

  /** Looks no more until it is asked to. */
  stop(): void {
    this.isOn = false;
    this.lastAnswer = null;
    this.isInDoubt = false;
    this.cancelNextLook?.();
    this.cancelNextLook = null;
  }

  private async lookOnce(): Promise<void> {
    this.cancelNextLook?.();
    this.cancelNextLook = null;
    try {
      const answer: string = textOf(await this.connections.running.now());
      this.hasFailed = false;
      if (this.isOn) {
        this.compare(answer);
      }
    } catch (error: unknown) {
      this.noteFailure(error);
    }
    if (this.isOn) {
      this.cancelNextLook = this.connections.clock.after(PAUSE_IN_MILLISECONDS, (): void => void this.look());
    }
  }

  private compare(answer: string): void {
    const isNews: boolean = this.isInDoubt || (this.lastAnswer !== null && this.lastAnswer !== answer);
    this.lastAnswer = answer;
    this.isInDoubt = false;
    if (isNews) {
      this.connections.onChange();
    }
  }

  private noteFailure(error: unknown): void {
    // Nobody knows what has changed meanwhile, so the next good look tells the pages to ask.
    this.isInDoubt = this.isOn;
    if (!this.hasFailed) {
      this.hasFailed = true;
      this.connections.report(error);
    }
  }
}

/** Writes an answer so that two of them can be compared, whatever the order in which the sessions were found. */
function textOf({ sessionIds, isComplete }: RunningSessionsReading): string {
  return JSON.stringify([isComplete, ...[...sessionIds].sort()]);
}
