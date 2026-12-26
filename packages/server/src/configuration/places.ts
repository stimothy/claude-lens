import { isAbsolute, join } from "node:path";

import { ConfigurationError } from "./configuration-error";

const BACKUP_FOLDER_NAME = "backups";
const CLAUDE_FOLDER_NAME = ".claude";
const DATA_FOLDER_NAME = ".claude-lens";
const DATABASE_FILE_NAME = "history.db";
const LOCK_FILE_NAME = "server.lock";
const LOG_FILE_NAME = "server.log";
const SERVER_FILE_NAME = "server.json";

/** Where the tool and Claude Code keep their files. It takes no setting to know this. */
export interface Places {
  /** The folder with the copies of the database from before a migration. It is there only once one was made. */
  backupFolder: string;
  /** The folder in which Claude Code keeps its files. The tool only reads there. */
  claudeFolder: string;
  /** The folder that holds everything the tool keeps. */
  dataFolder: string;
  /** The SQLite file with the history of the sessions. It lies in the data folder, which protects it. */
  databaseFile: string;
  /** The file whose lock a server holds for as long as it runs. Only the code of that lock may open it. */
  lockFile: string;
  /** The file that takes what a server in the background writes. One that runs in a terminal does not use it. */
  logFile: string;
  /** The file in which a server that runs says where it is found. */
  serverFile: string;
}

/**
 * Works out where the files are in a user's home folder. It reads nothing, so a mistake in the settings does not matter to
 * it, and it creates nothing.
 *
 * @throws {@link ConfigurationError} if the home folder is empty or relative, as it is when the variable HOME is. The
 * history would otherwise land in whatever folder the tool was started from.
 */
export function placesIn(homeFolder: string): Places {
  if (!isAbsolute(homeFolder)) {
    throw new ConfigurationError(`The home folder has to be an absolute path, but it is "${homeFolder}".`);
  }
  const dataFolder: string = join(homeFolder, DATA_FOLDER_NAME);

  return {
    backupFolder: join(dataFolder, BACKUP_FOLDER_NAME),
    claudeFolder: join(homeFolder, CLAUDE_FOLDER_NAME),
    dataFolder,
    databaseFile: join(dataFolder, DATABASE_FILE_NAME),
    lockFile: join(dataFolder, LOCK_FILE_NAME),
    logFile: join(dataFolder, LOG_FILE_NAME),
    serverFile: join(dataFolder, SERVER_FILE_NAME),
  };
}
