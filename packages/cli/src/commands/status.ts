import { Finding, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { addressOf, buildOf, localTime, silenceOf } from "./words";
import { Places } from "@claude-lens/server";

/** Tells whether the server of the user runs, and what a person may want to know of it. */
export async function status(
  { dataFolder, logFile }: Places,
  servers: Servers,
  { buildIdOnDisk, output }: Surroundings,
): Promise<ExitCode> {
  const found: Finding = await servers.find();
  switch (found.state) {
    case "absent":
      output.say("claude-lens does not run.");

      return ExitCode.NotDone;
    case "silent":
      output.warn(silenceOf(found.file));

      return ExitCode.NotDone;
    case "running":
      output.say(
        [
          `claude-lens runs on ${addressOf(found.file)}`,
          `  Started   ${localTime(found.file.startedAt)}, process ${found.file.processId}`,
          `  Build     ${buildOf(found, buildIdOnDisk())}`,
          `  Web app   ${found.health.webApp === "ready" ? "ready" : "missing. Stop claude-lens, run npm run build, and start it again."}`,
          `  Files     ${dataFolder}`,
          `  Log       ${logFile}, if it was started in the background`,
        ].join("\n"),
      );

      return ExitCode.Done;
  }
}
