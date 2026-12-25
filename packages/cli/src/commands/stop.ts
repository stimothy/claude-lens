import { Finding, FoundServer, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { silenceOf } from "./words";

// The server gives up a stop itself after 10 seconds, and then ends.
const LONGEST_STOP_IN_MILLISECONDS = 12_000;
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

/** Asks once more when the connection of the first answer was closed meanwhile, but only a server that is found again. */
async function askToStop(server: FoundServer, servers: Servers): Promise<void> {
  if (await server.askToStop()) {
    return;
  }
  const found: Finding = await servers.find();
  if (found.state === "running") {
    await found.askToStop();
  }
}

async function endsInTime({ file }: FoundServer, servers: Servers, clock: Surroundings["clock"]): Promise<boolean> {
  const end: number = clock.now() + LONGEST_STOP_IN_MILLISECONDS;
  while (!(await servers.hasEnded(file))) {
    if (clock.now() >= end) {
      return false;
    }
    await clock.pause(PAUSE_IN_MILLISECONDS);
  }

  return true;
}
