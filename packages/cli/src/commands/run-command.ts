import { Servers } from "../running-server";
import { readCommandLine, ServerWish, Wish } from "./command-line";
import { start } from "./start";
import { status } from "./status";
import { stop } from "./stop";
import { ExitCode, Surroundings } from "./surroundings";
import { Places, placesIn, reasonAfter } from "@claude-lens/server";

const USAGE = `Usage: claude-lens <command>

  start            Run the server in this terminal, until Ctrl and C or claude-lens stop ends it
    --port <port>  Listen on this port this time, whatever the settings say; 0 takes any free port
  stop             Stop the server
  status           Tell whether the server runs, where, and which build of claude-lens it is

  --help           Show this`;

/**
 * Does what the words behind `claude-lens` ask for, and tells how that went.
 *
 * Every error ends here, and is told without anything that could quote a session.
 */
export async function runCommand(words: string[], surroundings: Surroundings): Promise<ExitCode> {
  const { output }: Surroundings = surroundings;
  const wish: Wish = readCommandLine(words);
  switch (wish.command) {
    case "help":
      output.say(USAGE);

      return ExitCode.Done;
    case "none":
      output.warn(wish.problem === null ? USAGE : `${wish.problem}\n\n${USAGE}`);

      return ExitCode.WrongUse;
    default:
      try {
        return await carryOut(wish, surroundings);
      } catch (error: unknown) {
        output.warn(reasonAfter(`claude-lens ${wish.command} has failed.`, error));

        return ExitCode.NotDone;
      }
  }
}

function carryOut(wish: ServerWish, surroundings: Surroundings): Promise<ExitCode> {
  const homeFolder: string = surroundings.homeFolder();
  const { dataFolder, serverFile }: Places = placesIn(homeFolder);
  const servers: Servers = surroundings.serversOf(serverFile);
  switch (wish.command) {
    case "start":
      return start(wish.port, homeFolder, servers, surroundings);
    case "stop":
      return stop(servers, surroundings);
    case "status":
      return status(dataFolder, servers, surroundings);
  }
}
