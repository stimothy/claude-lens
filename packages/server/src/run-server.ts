import { once } from "node:events";

import { Configuration, readConfiguration } from "./configuration";
import { reasonAfter } from "./error-disclosure";
import { NodeProgram, Program } from "./node-program";
import { RunningServer, startServer } from "./start-server";
import { StopRequest } from "./stop-request";

/** How long a stop may take before the server gives it up and ends without it. Whoever waits for the end has to wait longer. */
export const LONGEST_STOP_IN_MILLISECONDS = 10_000;

const SUCCESS = 0;
const FAILURE = 1;
const CANNOT_START = "claude-lens cannot start.";
const HAS_FAILED = "claude-lens ends because something went wrong.";

/** What can be different from a normal run. */
export interface RunOptions {
  /** The port to listen on in place of the one in the settings. At 0, the system chooses a free one. */
  port?: number | undefined;
  /** The program that the server runs in, if it is not the process of Node.js. */
  program?: Program;
  /** The folder with the build of the web app, if it is not the one beside the code of the server. */
  webAppFolder?: string;
  /** How long open requests may go on when the server stops, in milliseconds. */
  grace?: number;
  /** How long the whole stop may take before the program ends without it, in milliseconds. */
  longestStop?: number;
}

/**
 * Runs the server until a signal or a request stops it, and then ends the program: with code 0 after a stop in order,
 * and with code 1 if the server cannot start or stop, if the reading of the transcripts ends by an error, if a stop takes
 * too long, or at once when a signal comes more than half a second after the first one or when nothing catches an error. A
 * stop by request does not count as a signal.
 *
 * Says where the server listens once it does, and warns about what the user should know. When it has copied the history
 * before it changed the tables, it says before that where the copy is. Whatever it writes quotes nothing of a session.
 *
 * @param homeFolder - The home folder of the user, in which the tool keeps its files.
 */
export async function runServer(homeFolder: string, options: RunOptions = {}): Promise<void> {
  const program: Program = options.program ?? new NodeProgram();
  // Comes first, so that nothing is written before it, not even a warning of Node.js about what was just loaded.
  program.takeOver((error: unknown): void => {
    program.warn(reasonAfter(HAS_FAILED, error));
    // Nobody knows what state the error has left behind, so nothing more is saved. The system frees the lock.
    program.exit(FAILURE);
  });
  const stop = new StopRequest(program, options.longestStop ?? LONGEST_STOP_IN_MILLISECONDS);
  let sentence: string = CANNOT_START;
  let exitCode: number = SUCCESS;
  try {
    const configuration: Configuration = readConfiguration(homeFolder);
    const server: RunningServer = await startServer(
      { ...configuration, port: options.port ?? configuration.port },
      {
        requestStop: (): void => stop.make(),
        onFailure: (error: unknown): void => {
          program.warn(reasonAfter(HAS_FAILED, error));
          exitCode = FAILURE;
          stop.make();
        },
        report: (error: unknown): void => program.report(error),
        say: (message: string): void => program.say(message),
        signal: stop.signal,
        ...(options.webAppFolder === undefined ? {} : { webAppFolder: options.webAppFolder }),
      },
    );
    sentence = HAS_FAILED;
    // Follows in the same turn as the first answer, so whoever has two answers of the server finds all of this written.
    program.say(listensOn(server.address));
    server.warnings.forEach((warning: string): void => program.warn(warning));
    if (!stop.signal.aborted) {
      await once(stop.signal, "abort");
    }
    await server.stop(options.grace);
  } catch (error: unknown) {
    if (!stop.signal.aborted || error !== stop.signal.reason) {
      program.warn(reasonAfter(sentence, error));
      exitCode = FAILURE;
    }
  }
  program.exit(exitCode);
}

/** The line that a server writes once it answers. */
export function listensOn(address: string): string {
  return `claude-lens listens on ${address}`;
}
