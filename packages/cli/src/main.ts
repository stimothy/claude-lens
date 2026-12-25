import { homedir } from "node:os";
import { setTimeout as pause } from "node:timers/promises";

import { Clock, runCommand } from "./commands";
import { isAlive, ServerFinder } from "./running-server";
import { buildIdOnDisk, runServer, Terminal } from "@claude-lens/server";

const SYSTEM_CLOCK: Clock = {
  now: (): number => performance.now(),
  pause: async (milliseconds: number): Promise<void> => {
    await pause(milliseconds);
  },
};

/**
 * Runs the command `claude-lens` for the user of this process, and leaves the code with which the process is going to end.
 *
 * @param words - What stands behind `claude-lens` on the command line.
 */
export async function main(words: string[]): Promise<void> {
  const terminal = new Terminal(process.stdout, process.stderr);
  terminal.dropFailedWrites();
  process.exitCode = await runCommand(words, {
    homeFolder: homedir,
    output: terminal,
    clock: SYSTEM_CLOCK,
    serversOf: (serverFile: string): ServerFinder => new ServerFinder(serverFile, isAlive),
    buildIdOnDisk,
    runServer,
  });
}
