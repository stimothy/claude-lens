import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";

import { Configuration } from "./configuration";
import { ConfigurationError } from "./configuration-error";
import { readSettings, SettingsReading } from "./settings";

const CLAUDE_FOLDER_NAME = ".claude";
const DATA_FOLDER_NAME = ".claude-lens";
const DATABASE_FILE_NAME = "history.db";
const LOCK_FILE_NAME = "server.lock";
const SETTINGS_FILE_NAME = "settings.json";
const NO_SETTINGS = "{}";

/**
 * Works out where the tool and Claude Code keep their files in a user's home folder, and reads the settings there if the
 * user has made any. It creates nothing.
 *
 * @throws {@link ConfigurationError} if the home folder is empty or relative, as it is when the variable HOME is. The
 * history would otherwise land in whatever folder the server was started from. Also if the settings cannot be read or one
 * of them has a wrong value.
 */
export function readConfiguration(homeFolder: string): Configuration {
  if (!isAbsolute(homeFolder)) {
    throw new ConfigurationError(`The home folder has to be an absolute path, but it is "${homeFolder}".`);
  }
  const dataFolder: string = join(homeFolder, DATA_FOLDER_NAME);
  const settingsFile: string = join(dataFolder, SETTINGS_FILE_NAME);
  const { settings, warnings }: SettingsReading = readSettings(textOf(settingsFile), settingsFile);

  return {
    claudeFolder: join(homeFolder, CLAUDE_FOLDER_NAME),
    dataFolder,
    databaseFile: join(dataFolder, DATABASE_FILE_NAME),
    lockFile: join(dataFolder, LOCK_FILE_NAME),
    port: settings.port,
    warnings,
  };
}

function textOf(settingsFile: string): string {
  try {
    return readFileSync(settingsFile, "utf8");
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return NO_SETTINGS;
    }

    throw new ConfigurationError(`${settingsFile} cannot be read.`, { cause: error });
  }
}
