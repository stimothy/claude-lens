import { homedir } from "node:os";

import { LogFile } from "./background";
import { NodeProgram, placesIn, runServer } from "@claude-lens/server";

// The program of the process in the background, which claude-lens start --detached starts. It is no command of its own.
const [port]: string[] = process.argv.slice(2);
const homeFolder: string = homedir();
const log = new LogFile(placesIn(homeFolder).logFile);

void runServer(homeFolder, {
  port: port === undefined ? undefined : Number(port),
  program: new NodeProgram({ output: log, errorOutput: log }),
});
