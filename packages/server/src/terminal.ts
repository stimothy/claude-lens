import { classOf, textOfError } from "./disclosure";
import { discloseError } from "./error-disclosure";

// Every method of the console of Node.js that writes to the terminal by itself. A test compares them with the console of the
// Node.js that runs it, so a method that is new there fails it.
const WRITING_METHODS = [
  "assert",
  "clear",
  "count",
  "debug",
  "dir",
  "dirxml",
  "error",
  "group",
  "groupCollapsed",
  "info",
  "log",
  "table",
  "timeEnd",
  "timeLog",
  "trace",
  "warn",
] as const;

/** A stream that takes text, such as the standard output of a process. */
export interface TextOutput {
  /** Calls the listener when a text could not be written, such as when nobody reads any more. */
  on(event: "error", listener: () => void): unknown;
  /** Takes a text. */
  write(text: string): unknown;
}

/** The part of a console that writes. */
export type WritingConsole = Pick<Console, (typeof WRITING_METHODS)[number]>;

/**
 * The one place through which the server and the command line write to the terminal, so that nothing of a session gets there by mistake: an
 * error passes the one list of the classes that quote nothing, and what other code writes to the console is only counted
 * up by its type.
 *
 * It never throws and never uses the console itself. What cannot be written is dropped, because the server is there for
 * the history and not for its log, and a stop has to end also when nobody reads what it says.
 */
export class Terminal {
  private readonly output: TextOutput;
  private readonly errorOutput: TextOutput;

  /** Takes where ordinary lines go, and where errors and warnings go. */
  constructor(output: TextOutput, errorOutput: TextOutput) {
    this.output = output;
    this.errorOutput = errorOutput;
  }

  /** Writes a line of the server's own words. */
  say(line: string): void {
    write(this.output, line);
  }

  /** Writes a line of the server's own words about something that is wrong. */
  warn(line: string): void {
    write(this.errorOutput, line);
  }

  /** Writes an error in its closed form. */
  report(error: unknown): void {
    this.warn(textOfError(discloseError(error)));
  }

  /** Listens for failed writes from now on. An error that a stream reports and nobody hears ends the process. */
  dropFailedWrites(): void {
    for (const stream of [this.output, this.errorOutput]) {
      stream.on("error", (): void => undefined);
    }
  }

  /** Puts its own methods in the place of those that write, also for code that has kept the console itself. */
  takeOver(console: WritingConsole): void {
    for (const method of WRITING_METHODS) {
      console[method] = (...values: unknown[]): void => this.hearConsole(method, values);
    }
  }

  private hearConsole(method: keyof WritingConsole, values: unknown[]): void {
    if (method === "assert") {
      const [condition, ...rest]: unknown[] = values;
      if (condition) {
        return;
      }
      values = rest;
    }
    if (values.length === 0) {
      this.warn(`Something was written with console.${method}.`);
    }
    for (const value of values) {
      if (isError(value)) {
        this.report(value);
      } else {
        this.warn(`Something of the type ${classOf(value)} was written with console.${method}, and is not shown.`);
      }
    }
  }
}

function write(stream: TextOutput, line: string): void {
  try {
    stream.write(`${line}\n`);
  } catch {
    // A stream that is closed can throw instead of reporting the failure. Neither is worth more than the line.
    return;
  }
}

function isError(value: unknown): boolean {
  try {
    return value instanceof Error;
  } catch {
    // Only something that hides what it is throws here, and the closed form then holds back all of it.
    return true;
  }
}
