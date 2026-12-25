import { Finding, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { alreadyRuns, warningsOfBuild } from "./words";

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
    // Comes first, because the build on the disk may be one that cannot be read.
    output.warn(alreadyRuns(found));
    warningsOfBuild(found, buildIdOnDisk()).forEach((line: string): void => output.warn(line));

    return ExitCode.NotDone;
  }
  await runServer(homeFolder, { port });

  return ExitCode.Done;
}
