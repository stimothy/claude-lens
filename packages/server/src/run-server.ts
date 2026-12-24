import { once } from "node:events";
import { inspect } from "node:util";

import { Configuration, ConfigurationError, readConfiguration } from "./configuration";
import { DatabaseNewerThanCodeError, LockFileReadOnlyError, ServerAlreadyRunningError } from "./database";
import { PortTakenError } from "./http-server";
import { NodeProgram, Program } from "./node-program";
import { RunningServer, startServer } from "./start-server";
import { StopRequest } from "./stop-request";

const LONGEST_STOP_IN_MILLISECONDS = 10_000;
const SUCCESS = 0;
const FAILURE = 1;
// The errors whose message tells the user all that there is to know. Any other one is told in full, with its cause.
const FORESEEN_ERRORS: (abstract new (...values: never[]) => Error)[] = [
  ConfigurationError,
  DatabaseNewerThanCodeError,
  LockFileReadOnlyError,
  PortTakenError,
  ServerAlreadyRunningError,
];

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
 * and with code 1 if the server cannot start or stop, if a stop takes too long, or at once when a signal comes more
 * than half a second after the first one. A stop by request does not count as a signal.
 *
 * Says where the server listens once it does, and warns about what the user should know. An error that nothing catches
 * also ends the program with code 1, as Node.js does by itself.
 *
 * @param homeFolder - The home folder of the user, in which the tool keeps its files.
 */
export async function runServer(homeFolder: string, options: RunOptions = {}): Promise<void> {
  const program: Program = options.program ?? new NodeProgram();
  const stop = new StopRequest(program, options.longestStop ?? LONGEST_STOP_IN_MILLISECONDS);
  try {
    const configuration: Configuration = readConfiguration(homeFolder);
    const server: RunningServer = await startServer(
      { ...configuration, port: options.port ?? configuration.port },
      {
        requestStop: (): void => stop.make(),
        signal: stop.signal,
        ...(options.webAppFolder === undefined ? {} : { webAppFolder: options.webAppFolder }),
      },
    );
    program.say(`claude-lens listens on ${server.address}`);
    server.warnings.forEach((warning: string): void => program.warn(warning));
    if (!stop.signal.aborted) {
      await once(stop.signal, "abort");
    }
    await server.stop(options.grace);
  } catch (error: unknown) {
    if (!stop.signal.aborted || error !== stop.signal.reason) {
      program.warn(messageFor(error));
      program.exit(FAILURE);

      return;
    }
  }
  program.exit(SUCCESS);
}

function messageFor(error: unknown): string {
  const foreseen: boolean = FORESEEN_ERRORS.some(
    (kind: abstract new (...values: never[]) => Error): boolean => error instanceof kind,
  );

  return foreseen && error instanceof Error ? `claude-lens cannot start. ${error.message}` : inspect(error);
}
