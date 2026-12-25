import { readFileSync } from "node:fs";
import { join } from "node:path";

import { Configuration } from "./configuration";
import { ConfigurationError } from "./configuration-error";
import { Places, placesIn } from "./places";
import { readSettings, SettingsReading } from "./settings";

const SETTINGS_FILE_NAME = "settings.json";
const NO_SETTINGS = "{}";

/**
 * Works out where the tool and Claude Code keep their files in a user's home folder, and reads the settings there if the
 * user has made any. It creates nothing.
 *
 * @throws {@link ConfigurationError} if the home folder is empty or relative, if the settings cannot be read or if one of
 * them has a wrong value.
 */
export function readConfiguration(homeFolder: string): Configuration {
  const places: Places = placesIn(homeFolder);
  const settingsFile: string = join(places.dataFolder, SETTINGS_FILE_NAME);
  const { settings, warnings }: SettingsReading = readSettings(textOf(settingsFile), settingsFile);

  return { ...places, port: settings.port, warnings };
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
