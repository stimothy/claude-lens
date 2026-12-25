import { Finding, FoundServer, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { addressOf, buildOf, localTime } from "./words";

/**
 * Runs the server in this process until it is stopped. Does nothing when the server of the user already answers. One that
 * is silent is no reason not to try: the lock on the data folder alone decides whether a server may start, and whoever is
 * refused by it says so.
 */
export async function start(
  port: number | undefined,
  homeFolder: string,
  servers: Servers,
  { buildIdOnDisk, output, runServer }: Surroundings,
): Promise<ExitCode> {
  const found: Finding = await servers.find();
  if (found.state === "running") {
    const { file, health }: FoundServer = found;
    output.warn(
      `claude-lens already runs on ${addressOf(file)} (process ${file.processId}, since ${localTime(file.startedAt)}).`,
    );
    if (health.build !== buildIdOnDisk()) {
      output.warn(`It runs the build ${buildOf(found, buildIdOnDisk())}`);
    }

    return ExitCode.NotDone;
  }
  await runServer(homeFolder, { port });

  return ExitCode.Done;
}
