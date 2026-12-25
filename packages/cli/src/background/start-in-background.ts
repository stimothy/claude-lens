import { ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { closeSync, fchmodSync, openSync } from "node:fs";

import { BackgroundServer } from "./background-server";
import { textsOf } from "./log-entry";
import { LogFile } from "./log-file";
import { LogUnusableError } from "./log-unusable-error";
import { createDataFolder, Places } from "@claude-lens/server";

const ONLY_THE_USER = 0o600;

/**
 * Starts a server in a process of its own, which has no terminal and goes on when this one ends or its terminal is closed.
 * What Node.js itself says there, such as when it cannot load the program, goes to the log too. The process works in the
 * data folder, so that it holds no other folder or disk busy. Creates the data folder and the log if they are missing.
 *
 * Tells only that there is a process, and not whether the server in it has started.
 *
 * @param program - The file with the program of the server.
 * @param port - The port for this start, or `undefined` to leave it to the settings.
 * @throws {@link LogUnusableError} if the log cannot be opened.
 * @throws An error of the system if the data folder cannot be used or the process cannot be started.
 */
export async function startInBackground(
  program: string,
  port: number | undefined,
  { dataFolder, logFile }: Pick<Places, "dataFolder" | "logFile">,
): Promise<BackgroundServer> {
  createDataFolder(dataFolder);
  const output: number = openLog(logFile);
  try {
    const log = new LogFile(logFile);
    const sizeBefore: number = log.size();
    const child: ChildProcess = spawn(process.execPath, [program, ...(port === undefined ? [] : [String(port)])], {
      cwd: dataFolder,
      detached: true,
      stdio: ["ignore", output, output],
      windowsHide: true,
    });
    let hasEnded = false;
    child.on("exit", (): void => {
      hasEnded = true;
    });
    await once(child, "spawn");
    // The command may end while the server runs.
    child.unref();
    // Only a process that could not be started has no ID.
    const processId: number = child.pid as number;

    return {
      processId,
      hasEnded: (): boolean => hasEnded,
      words: (): string[] => textsOf(log.readFrom(sizeBefore), processId),
    };
  } finally {
    closeSync(output);
  }
}

/**
 * Opens the log so that everything is added at its end, also after it has begun anew.
 *
 * @throws {@link LogUnusableError} if the system does not allow it.
 */
function openLog(file: string): number {
  try {
    const log: number = openSync(file, "a", ONLY_THE_USER);
    fchmodSync(log, ONLY_THE_USER);

    return log;
  } catch (error: unknown) {
    throw new LogUnusableError(error);
  }
}
