import { BrowserNotOpenedError } from "../browser";
import { Finding, Servers } from "../running-server";
import { ExitCode, Surroundings } from "./surroundings";
import { addressOf, silenceOf, warningsOfBuild } from "./words";

/**
 * Opens the page of the server of the user. It starts no server, because one would then go on running that nobody has asked
 * for, and it opens no address that somebody else could answer.
 */
export async function open(servers: Servers, { browser, buildIdOnDisk, output }: Surroundings): Promise<ExitCode> {
  const found: Finding = await servers.find();
  switch (found.state) {
    case "absent":
      output.warn("claude-lens does not run. Start it with claude-lens start --detached.");

      return ExitCode.NotDone;
    case "silent":
      output.warn(`${silenceOf(found.file)} No page was opened.`);

      return ExitCode.NotDone;
    case "running":
      warningsOfBuild(found, buildIdOnDisk()).forEach((line: string): void => output.warn(line));
      if (found.health.webApp === "missing") {
        output.warn(
          "The web app is not built, so there is no page to open. " +
            "Stop claude-lens, run npm run build, and start it again.",
        );

        return ExitCode.NotDone;
      }

      return openPage(addressOf(found.file), { browser, output });
  }
}

async function openPage(
  address: string,
  { browser, output }: Pick<Surroundings, "browser" | "output">,
): Promise<ExitCode> {
  output.say(`claude-lens opens ${address} in your browser.`);
  try {
    await browser.open(address);

    return ExitCode.Done;
  } catch (error: unknown) {
    if (!(error instanceof BrowserNotOpenedError)) {
      throw error;
    }
    output.warn(`The browser could not be opened. Open ${address} yourself.`);

    return ExitCode.NotDone;
  }
}
