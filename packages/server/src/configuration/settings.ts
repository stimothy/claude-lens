import { z } from "zod";

import { ConfigurationError } from "./configuration-error";

/** The port that the server listens on unless a setting names another one. It spells CLENS on the keys of a phone. */
export const DEFAULT_PORT = 25367;

// Below lie the ports that only an administrator may use on some systems.
const LOWEST_PORT = 1024;
const HIGHEST_PORT = 65535;

const JSON_OBJECT: z.ZodType<Record<string, unknown>> = z.record(z.string(), z.unknown());
const PORT: z.ZodType<number> = z.int().min(LOWEST_PORT).max(HIGHEST_PORT).default(DEFAULT_PORT);

/** What the user can change about the tool. */
export interface Settings {
  /** The port of the address that the server listens on. */
  port: number;
}

/** The settings, and what the user should hear about the file that they come from. */
export interface SettingsReading {
  /** Every setting, with the default for each one that the file leaves out. */
  settings: Settings;
  /** One sentence for each setting that this version does not know. */
  warnings: string[];
}

/**
 * Reads the text of the settings file, whose path only the messages need.
 *
 * A setting that is not known is only a warning, because a newer version of the tool may have added it.
 *
 * @throws {@link ConfigurationError} if the text is no JSON object or a known setting has a wrong value.
 */
export function readSettings(text: string, file: string): SettingsReading {
  const { port, ...unknownSettings }: Record<string, unknown> = jsonObject(text, file);
  const checkedPort: z.ZodSafeParseResult<number> = PORT.safeParse(port);
  if (!checkedPort.success) {
    throw new ConfigurationError(
      `The setting "port" in ${file} has to be a whole number from ${LOWEST_PORT} to ${HIGHEST_PORT}.`,
    );
  }

  return {
    settings: { port: checkedPort.data },
    warnings: Object.keys(unknownSettings).map(
      (name: string): string => `${file} holds the setting "${name}", which this version of claude-lens does not know.`,
    ),
  };
}

function jsonObject(text: string, file: string): Record<string, unknown> {
  try {
    // Some editors begin a file with a byte order mark, which a person does not see and JSON does not allow.
    return JSON_OBJECT.parse(JSON.parse(text.replace(/^\uFEFF/, "")));
  } catch (error: unknown) {
    throw new ConfigurationError(`${file} has to hold a JSON object, such as {"port": ${DEFAULT_PORT}}.`, {
      cause: error,
    });
  }
}
