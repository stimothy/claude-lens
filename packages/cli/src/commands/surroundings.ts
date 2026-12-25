import { BackgroundServer } from "../background";
import { Browser } from "../browser";
import { Servers } from "../running-server";
import { Places } from "@claude-lens/server";

/** How a command ends, for the program that has started it. */
export enum ExitCode {
  /** What was asked for is so. */
  Done = 0,
  /** What was asked for is not so, and the output says why. */
  NotDone = 1,
  /** The command was used in a wrong way. */
  WrongUse = 2,
}

/** Tells the person who has started the command something, a line at a time. */
export interface Output {
  /** Writes a result. */
  say(line: string): void;
  /** Writes a warning or a refusal. */
  warn(line: string): void;
}

/** Tells the time and lets it pass. */
export interface Clock {
  /** The milliseconds since some moment, on a clock that is never set back. */
  now(): number;
  /** Waits for some milliseconds. */
  pause(milliseconds: number): Promise<void>;
}

/** What the commands need from outside, so that a test can put something else in its place. */
export interface Surroundings {
  /** Finds the home folder of the user, in which the tool keeps its files. */
  homeFolder: () => string;
  /** Takes the words of the commands. */
  output: Output;
  /** Measures how long a command waits. */
  clock: Clock;
  /** Finds the server that has written this file. */
  serversOf: (serverFile: string) => Servers;
  /** Tells the ID of the build that a start would run, or `null` if it is none. */
  buildIdOnDisk: () => string | null;
  /** Runs the server until it is stopped, and ends the process itself then. */
  runServer: (homeFolder: string, options: { port?: number | undefined }) => Promise<void>;
  /** Starts the server in a process of its own, which goes on when the command has ended. */
  startInBackground: (port: number | undefined, places: Places) => Promise<BackgroundServer>;
  /** Shows the page of the server to the user. */
  browser: Browser;
}
