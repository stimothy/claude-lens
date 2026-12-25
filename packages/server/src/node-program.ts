import { Terminal, TextOutput, WritingConsole } from "./terminal";

// A person presses Ctrl and C, a system or another program ends this one, and the terminal that it runs in is closed.
const SIGNALS_TO_END: NodeJS.Signals[] = ["SIGINT", "SIGTERM", "SIGHUP"];
// An error that nothing catches, and a rejection that nothing handles.
const UNCAUGHT: string[] = ["uncaughtException", "unhandledRejection"];

/** What the server needs of the program that it runs in. */
export interface Program {
  /** Ends the program at once. */
  exit(code: number): void;
  /** Tells the time in milliseconds since some moment, on a clock that is never set back. */
  now(): number;
  /** Calls the listener for every signal that asks the program to end, which then no longer ends by itself. */
  onSignal(listener: () => void): void;
  /** Tells the person who started the program of an error, with nothing that could quote a session. */
  report(error: unknown): void;
  /** Tells the person who started the program something. */
  say(message: string): void;
  /**
   * Makes sure that whatever the program writes from now on quotes nothing of a session, also what other code writes and
   * what Node.js itself warns of. An error that nothing catches goes to the listener, and no longer ends the program by
   * itself.
   */
  takeOver(onUncaught: (error: unknown) => void): void;
  /** Tells that person that something is wrong. */
  warn(message: string): void;
}

/** What tells of the events of a process, which are the signals, the warnings and the uncaught errors. */
export interface ProcessEvents {
  /** The listeners for an event at this moment. */
  listeners(event: string): unknown[];
  /** Calls the listener no more. */
  off(event: string, listener: (value: unknown) => void): unknown;
  /** Calls the listener for every event of that name. */
  on(event: string, listener: (value: unknown) => void): unknown;
}

/** The parts of a process that the program uses. Outside of a test, they are those of the process itself. */
export interface ProcessParts {
  /** Tells of what happens to the process. */
  events?: ProcessEvents;
  /** The console that other code writes to. */
  console?: WritingConsole;
  /** Where ordinary lines go. */
  output?: TextOutput;
  /** Where errors and warnings go. */
  errorOutput?: TextOutput;
}

/** The process of Node.js. */
export class NodeProgram implements Program {
  private readonly events: ProcessEvents;
  private readonly console: WritingConsole;
  private readonly terminal: Terminal;

  /** Takes the parts that a test puts in the place of the real ones. */
  constructor(parts: ProcessParts = {}) {
    this.events = parts.events ?? process;
    this.console = parts.console ?? console;
    this.terminal = new Terminal(parts.output ?? process.stdout, parts.errorOutput ?? process.stderr);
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
      this.events.on(signal, listener);
    }
  }

  /** Writes an error to the standard error, in its closed form. */
  report(error: unknown): void {
    this.terminal.report(error);
  }

  /** Writes a line to the standard output. */
  say(message: string): void {
    this.terminal.say(message);
  }

  /** Takes over the console, the warnings and the uncaught errors of the whole process. */
  takeOver(onUncaught: (error: unknown) => void): void {
    this.terminal.dropFailedWrites();
    this.terminal.takeOver(this.console);
    // The listener of Node.js itself writes the message of a warning to the terminal. Only those that are here now go.
    for (const listener of this.events.listeners("warning")) {
      this.events.off("warning", listener as (value: unknown) => void);
    }
    this.events.on("warning", (warning: unknown): void => {
      this.terminal.warn("Node.js warns:");
      this.terminal.report(warning);
    });
    for (const event of UNCAUGHT) {
      this.events.on(event, (error: unknown): void => onUncaught(error));
    }
  }

  /** Writes a line to the standard error. */
  warn(message: string): void {
    this.terminal.warn(message);
  }
}
