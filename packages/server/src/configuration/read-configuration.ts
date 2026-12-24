import { isAbsolute, join } from "node:path";

import { Configuration } from "./configuration";
import { ConfigurationError } from "./configuration-error";

const DATA_FOLDER_NAME = ".claude-lens";
const DATABASE_FILE_NAME = "history.db";

/**
 * Works out where the tool keeps its files in a user's home folder. It creates nothing.
 *
 * @throws {@link ConfigurationError} if the home folder is empty or relative, as it is when the variable HOME is. The
 * history would otherwise land in whatever folder the server was started from.
 */
export function readConfiguration(homeFolder: string): Configuration {
  if (!isAbsolute(homeFolder)) {
    throw new ConfigurationError(`The home folder has to be an absolute path, but it is "${homeFolder}".`);
  }
  const dataFolder: string = join(homeFolder, DATA_FOLDER_NAME);

  return { dataFolder, databaseFile: join(dataFolder, DATABASE_FILE_NAME) };
}
