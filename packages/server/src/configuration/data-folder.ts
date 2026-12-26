import { chmodSync, mkdirSync } from "node:fs";

const ONLY_THE_USER = 0o700;

/**
 * Creates the data folder, or a folder in it, if it is missing, and lets nobody but the user into it.
 *
 * Takes the access of others away from an existing folder too, because the files in it do not protect themselves. On
 * Windows the access is left as it is.
 */
export function createDataFolder(dataFolder: string): void {
  mkdirSync(dataFolder, { recursive: true, mode: ONLY_THE_USER });
  chmodSync(dataFolder, ONLY_THE_USER);
}
