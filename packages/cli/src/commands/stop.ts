import { Finding, FoundServer, isSameServer, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { silenceOf } from "./words";
import { LONGEST_STOP_IN_MILLISECONDS } from "@claude-lens/server";

// Leaves the server the time to give up a stop itself, and then to end.
const LONGEST_WAIT_IN_MILLISECONDS: number = LONGEST_STOP_IN_MILLISECONDS + 2000;
const PAUSE_IN_MILLISECONDS = 50;

/** Asks the server of the user to stop, and waits until it has ended. A server that does not run is what was asked for. */
export async function stop(servers: Servers, { clock, output }: Surroundings): Promise<ExitCode> {
  const found: Finding = await servers.find();
  switch (found.state) {
    case "absent":
      output.say("claude-lens does not run.");

      return ExitCode.Done;
    case "silent":
      output.warn(`${silenceOf(found.file)} It was not asked to stop.`);

      return ExitCode.NotDone;
    case "running":
      await askToStop(found, servers);
      if (await endsInTime(found, servers, clock)) {
        output.say("claude-lens has stopped.");

        return ExitCode.Done;
      }
      output.warn(`claude-lens did not stop in time (process ${found.file.processId}).`);

      return ExitCode.NotDone;
  }
}

/**
 * Asks once more when the connection of the first answer was closed meanwhile, but only when the same server is found again.
 * Another one has been started since, after the first had ended, and nobody has asked for its end.
 */
async function askToStop(server: FoundServer, servers: Servers): Promise<void> {
  if (await server.askToStop()) {
    return;
  }
  const found: Finding = await servers.find();
  if (found.state === "running" && isSameServer(found.file, server.file)) {
    await found.askToStop();
  }
}

async function endsInTime({ file }: FoundServer, servers: Servers, clock: Surroundings["clock"]): Promise<boolean> {
  const end: number = clock.now() + LONGEST_WAIT_IN_MILLISECONDS;
  while (!(await servers.hasEnded(file))) {
    if (clock.now() >= end) {
      return false;
    }
    await clock.pause(PAUSE_IN_MILLISECONDS);
  }

  return true;
}
