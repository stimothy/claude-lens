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
  /** Hears that the answer is another one than at the last look. */
  onChange: () => void;
  /** Hears of a mistake in the code that looks, which ends the watch until somebody asks for a look again. */
  report: ErrorReport;
}

/** Looks every five seconds which sessions run, because no transcript changes when one starts or ends. */
export class RunningWatch {
  private readonly connections: RunningWatchConnections;
  /** The looks one after the other, so that an older answer never comes after a newer one. */
  private looks: Promise<void> = Promise.resolve();
  private lastAnswer: string | null = null;
  private cancelNextLook: (() => void) | null = null;
  private isOn = false;

  /** Connects the watch, which does not look until it is asked to. */
  constructor(connections: RunningWatchConnections) {
    this.connections = connections;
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
    this.cancelNextLook?.();
    this.cancelNextLook = null;
  }

  private async lookOnce(): Promise<void> {
    this.cancelNextLook?.();
    this.cancelNextLook = null;
    try {
      const answer: string = textOf(await this.connections.running.now());
      if (!this.isOn) {
        return;
      }
      const hasChanged: boolean = this.lastAnswer !== null && this.lastAnswer !== answer;
      this.lastAnswer = answer;
      if (hasChanged) {
        this.connections.onChange();
      }
      this.cancelNextLook = this.connections.clock.after(PAUSE_IN_MILLISECONDS, (): void => void this.look());
    } catch (error: unknown) {
      this.connections.report(error);
    }
  }
}

/** Writes an answer so that two of them can be compared, whatever the order in which the sessions were found. */
function textOf({ sessionIds, isComplete }: RunningSessionsReading): string {
  return JSON.stringify([isComplete, ...[...sessionIds].sort()]);
}
