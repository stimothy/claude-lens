// A person presses Ctrl and C, a system or another program ends this one, and the terminal that it runs in is closed.
const SIGNALS_TO_END: NodeJS.Signals[] = ["SIGINT", "SIGTERM", "SIGHUP"];

/** What the server needs of the program that it runs in. */
export interface Program {
  /** Ends the program at once. */
  exit(code: number): void;
  /** Tells the time in milliseconds since some moment, on a clock that is never set back. */
  now(): number;
  /** Calls the listener for every signal that asks the program to end, which then no longer ends by itself. */
  onSignal(listener: () => void): void;
  /** Tells the person who started the program something. */
  say(message: string): void;
  /** Tells that person that something is wrong. */
  warn(message: string): void;
}

/** Tells of the signals that a process gets. */
export interface SignalSource {
  /** Calls the listener for every signal of that name. */
  on(signal: NodeJS.Signals, listener: () => void): unknown;
}

/** The process of Node.js. */
export class NodeProgram implements Program {
  private readonly signals: SignalSource;

  /** Takes where the signals come from, which is the process itself outside of a test. */
  constructor(signals: SignalSource = process) {
    this.signals = signals;
  }

  /** Ends the process at once, whatever still runs in it. */
  exit(code: number): void {
    process.exit(code);
  }

  /** Tells how long the process has run. */
  now(): number {
    return performance.now();
  }

  /** Listens for the three signals that end a program unless it listens for them. */
  onSignal(listener: () => void): void {
    for (const signal of SIGNALS_TO_END) {
      this.signals.on(signal, listener);
    }
  }

  /** Writes a line to the standard output. */
  say(message: string): void {
    console.log(message);
  }

  /** Writes a line to the standard error. */
  warn(message: string): void {
    console.error(message);
  }
}
