import { BackgroundServer, LogUnusableError } from "../background";
import { Finding, FoundServer, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { addressOf, alreadyRuns, silenceOf, warningsOfBuild } from "./words";
import { listensOn, Places, reasonAfter } from "@claude-lens/server";

const LONGEST_START_IN_MILLISECONDS = 30_000;
const PAUSE_IN_MILLISECONDS = 50;

/** What was seen of a server that was just started: it answers, its process has ended, or neither within the limit. */
type Beginning = FoundServer | "ended" | "still starting";

/**
 * Starts the server in the background and waits until it answers. A server of the user that already answers is what was
 * asked for. As with a start in the terminal, one that is silent is no reason not to try.
 */
export async function startDetached(
  port: number | undefined,
  places: Places,
  servers: Servers,
  surroundings: Surroundings,
): Promise<ExitCode> {
  const { clock, output }: Surroundings = surroundings;
  const found: Finding = await servers.find();
  if (found.state === "running") {
    return tellThatItRuns(found, surroundings);
  }
  let server: BackgroundServer;
  try {
    server = await surroundings.startInBackground(port, places);
  } catch (error: unknown) {
    if (!(error instanceof LogUnusableError)) {
      throw error;
    }
    output.warn(
      reasonAfter(
        `claude-lens cannot start in the background, because ${places.logFile} cannot be opened.`,
        error.cause,
      ),
    );

    return ExitCode.NotDone;
  }
  const beginning: Beginning = await beginningOf(server, servers, clock);
  switch (beginning) {
    case "ended":
      return tellOfEnd(server, places, servers, surroundings);
    case "still starting":
      output.warn(
        `claude-lens still starts (process ${server.processId}). claude-lens status tells when it is ready.\n` +
          `Its log: ${places.logFile}`,
      );

      return ExitCode.NotDone;
    default:
      warningsIn(server, beginning).forEach((line: string): void => output.warn(line));
      output.say(
        `claude-lens runs in the background on ${addressOf(beginning.file)} (process ${server.processId}).\n` +
          `Its log: ${places.logFile}`,
      );

      return ExitCode.Done;
  }
}

/**
 * Waits until the server has answered twice. The first answer can arrive a moment before the server has written its warnings
 * to the log. It has written them once it answers again, because it does so in the same turn as it begins to answer.
 */
async function beginningOf(
  server: BackgroundServer,
  servers: Servers,
  clock: Surroundings["clock"],
): Promise<Beginning> {
  const end: number = clock.now() + LONGEST_START_IN_MILLISECONDS;
  let hasAnswered = false;
  for (let rest: number = LONGEST_START_IN_MILLISECONDS; rest > 0; rest = end - clock.now()) {
    const found: Finding = await servers.findProcess(server.processId, rest);
    if (found.state === "running") {
      if (hasAnswered) {
        return found;
      }
      hasAnswered = true;
      continue;
    }
    if (server.hasEnded()) {
      return "ended";
    }
    await clock.pause(PAUSE_IN_MILLISECONDS);
  }

  return "still starting";
}

/** The server also writes to its log where it listens, which the command says itself. */
function warningsIn(server: BackgroundServer, { file }: FoundServer): string[] {
  return server.words().filter((text: string): boolean => text !== listensOn(addressOf(file)));
}

/**
 * Looks once more for a server, because two starts at the same time are no failure when one of them succeeds: the other one
 * is refused by the lock. In every other case, the user hears what the server has said, or that it left no word: an entry
 * that cannot be written, such as when the disk is full, is dropped.
 */
async function tellOfEnd(
  server: BackgroundServer,
  { logFile }: Places,
  servers: Servers,
  surroundings: Surroundings,
): Promise<ExitCode> {
  const found: Finding = await servers.find();
  if (found.state === "running") {
    return tellThatItRuns(found, surroundings);
  }
  const words: string[] = server.words();
  const lines: string[] = [
    ...words,
    ...(found.state === "silent" ? [silenceOf(found.file)] : []),
    `The server that was started in the background has ended (process ${server.processId}). Its log: ${logFile}`,
    ...(words.length === 0 ? ["The log does not say why. claude-lens start may show it in this terminal."] : []),
  ];
  lines.forEach((line: string): void => surroundings.output.warn(line));

  return ExitCode.NotDone;
}

function tellThatItRuns(found: FoundServer, { buildIdOnDisk, output }: Surroundings): ExitCode {
  output.say(alreadyRuns(found));
  warningsOfBuild(found, buildIdOnDisk()).forEach((line: string): void => output.warn(line));

  return ExitCode.Done;
}
