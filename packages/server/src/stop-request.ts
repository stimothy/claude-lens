import { Program } from "./node-program";

const FAILURE = 1;

/**
 * The wish that the server stops, which comes from a signal or from a request, also while the server still starts.
 *
 * From then on the program has a limited time to end. The limit cannot cut short a step that blocks the process, such as
 * a write that waits for the database, so the program can take as long as that step.
 */
export class StopRequest {
  private limit: NodeJS.Timeout | undefined;
  private readonly longestStop: number;
  private readonly program: Program;
  private signals = 0;
  private readonly stop = new AbortController();

  /** Listens for the signals of the program. The second one ends it at once. */
  constructor(program: Program, longestStop: number) {
    this.program = program;
    this.longestStop = longestStop;
    program.onSignal((): void => this.hearSignal());
  }

  /** Is aborted once the server should stop. */
  get signal(): AbortSignal {
    return this.stop.signal;
  }

  /** Asks for the stop. Asking again changes nothing. */
  make(): void {
    this.limit ??= setTimeout((): void => this.giveUp(), this.longestStop);
    this.stop.abort();
  }

  /** Says that nothing is left to wait for. */
  isDone(): void {
    clearTimeout(this.limit);
  }

  private giveUp(): void {
    this.program.warn("claude-lens did not stop in time and was ended.");
    this.program.exit(FAILURE);
  }

  private hearSignal(): void {
    this.signals += 1;
    if (this.signals > 1) {
      this.program.exit(FAILURE);
    }
    this.make();
  }
}
