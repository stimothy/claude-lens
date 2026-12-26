import { z } from "zod";

import { findModel, ModelCatalog } from "../../pricing";
import { SettingsFileState } from "@claude-lens/contract";

/** What a file says that sets nothing for auto-compact, or that is not there. */
export const NOTHING_SET: AutoCompactFields = {
  isEnabled: null,
  window: null,
  modelWindows: new Map(),
  variables: {
    window: null,
    percentage: null,
    isAutoCompactDisabled: null,
    isCompactDisabled: null,
    isExtendedContextDisabled: null,
    contextWindow: null,
  },
  valuesNotUnderstood: 0,
  unknownModels: 0,
};

/** The smallest window that a setting can name. Only the variable can name less, and Claude Code then takes this one. */
export const SMALLEST_WINDOW_IN_TOKENS = 100_000;
// Some editors begin a file with it.
const BYTE_ORDER_MARK = "\uFEFF";
const TOKENS_PER_SUFFIX: Record<string, number> = { k: 1000, M: 1_000_000 };
const WORDS_FOR_ON: string[] = ["1", "true", "yes", "on"];
const WORDS_FOR_OFF: string[] = ["0", "false", "no", "off"];

// The models that the aliases of Claude Code stand for with the API of Claude, as its documentation said on 2026-12-26.
const MODELS_OF_ALIASES: ReadonlyMap<string, string> = new Map([
  ["best", "claude-opus-5-6"],
  ["fable", "claude-fable-5-2"],
  ["haiku", "claude-haiku-5-5"],
  ["opus", "claude-opus-5-6"],
  ["sonnet", "claude-sonnet-5-6"],
]);

// These name all that is taken from the file. Whatever else it holds is dropped here, before anything looks at it.
const SETTINGS: z.ZodType<KnownSettings> = z.object({
  autoCompactEnabled: z.unknown().optional(),
  autoCompactWindow: z.unknown().optional(),
  modelSettings: z.unknown().optional(),
  env: z.unknown().optional(),
});
const MODEL_ENTRY: z.ZodType<KnownModelEntry> = z.object({ autoCompactWindow: z.unknown().optional() });
const VARIABLES: z.ZodType<KnownVariables> = z.object({
  CLAUDE_CODE_AUTO_COMPACT_WINDOW: z.unknown().optional(),
  CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: z.unknown().optional(),
  DISABLE_AUTO_COMPACT: z.unknown().optional(),
  DISABLE_COMPACT: z.unknown().optional(),
  CLAUDE_CODE_DISABLE_1M_CONTEXT: z.unknown().optional(),
  CLAUDE_CODE_MAX_CONTEXT_TOKENS: z.unknown().optional(),
});

const WINDOW: z.ZodType<number> = z.int().min(SMALLEST_WINDOW_IN_TOKENS);
const MODEL_WINDOW: z.ZodType<number | "auto"> = z.union([WINDOW, z.literal("auto")]);
// Digits, digits with a single separator between them, or digits with an exponent, such as 200000, 200_000 and 2e5.
const NUMBER_AS_TEXT: z.ZodType<number> = z
  .string()
  .regex(/^(\d+(_\d+)*|\d+(\.\d+)?e\+?\d+)$/i)
  .transform((text: string): number => Number(text.replaceAll("_", "")));
const NUMBER_WITH_SUFFIX: z.ZodType<number> = z
  .string()
  .regex(/^\d+[kM]$/)
  .transform((text: string): number => parseInt(text, 10) * (TOKENS_PER_SUFFIX[text.slice(-1)] ?? 1));
const TOKEN_COUNT: z.ZodType<number> = NUMBER_AS_TEXT.pipe(z.int().positive());
const TOKEN_COUNT_WITH_SUFFIX: z.ZodType<number> = z
  .union([NUMBER_AS_TEXT, NUMBER_WITH_SUFFIX])
  .pipe(z.int().positive());
const PERCENTAGE: z.ZodType<number> = NUMBER_AS_TEXT.pipe(z.int().min(1).max(100));
const SWITCH: z.ZodType<boolean> = z
  .string()
  .toLowerCase()
  .pipe(z.enum([...WORDS_FOR_ON, ...WORDS_FOR_OFF]))
  .transform((word: string): boolean => WORDS_FOR_ON.includes(word));

/** The settings that are taken, before anything has checked their values. */
interface KnownSettings {
  autoCompactEnabled?: unknown;
  autoCompactWindow?: unknown;
  modelSettings?: unknown;
  env?: unknown;
}

/** The same of an entry of `modelSettings`. */
type KnownModelEntry = Pick<KnownSettings, "autoCompactWindow">;

/** The same of the variables for the environment. */
interface KnownVariables {
  CLAUDE_CODE_AUTO_COMPACT_WINDOW?: unknown;
  CLAUDE_AUTOCOMPACT_PCT_OVERRIDE?: unknown;
  DISABLE_AUTO_COMPACT?: unknown;
  DISABLE_COMPACT?: unknown;
  CLAUDE_CODE_DISABLE_1M_CONTEXT?: unknown;
  CLAUDE_CODE_MAX_CONTEXT_TOKENS?: unknown;
}

/** What the variables for the environment say that the settings file sets. A variable that it does not set is `null`. */
export interface AutoCompactVariables {
  /** `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, as the number that is written there, which can be below what Claude Code takes. */
  window: number | null;
  /** `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`, from 1 to 100. */
  percentage: number | null;
  /** `DISABLE_AUTO_COMPACT`. */
  isAutoCompactDisabled: boolean | null;
  /** `DISABLE_COMPACT`. */
  isCompactDisabled: boolean | null;
  /** `CLAUDE_CODE_DISABLE_1M_CONTEXT`. */
  isExtendedContextDisabled: boolean | null;
  /** `CLAUDE_CODE_MAX_CONTEXT_TOKENS`. */
  contextWindow: number | null;
}

/** All that is taken from the settings file of Claude Code. It holds no text of it. */
export interface AutoCompactFields {
  /** The setting `autoCompactEnabled`, or `null` when it is not there. */
  isEnabled: boolean | null;
  /** The setting `autoCompactWindow` in tokens, or `null` when it is not there. */
  window: number | null;
  /** The window that `modelSettings` holds for a model, by the ID that the catalog has for it. */
  modelWindows: ReadonlyMap<string, number | "auto">;
  /** What the file sets for the environment. */
  variables: AutoCompactVariables;
  /** How many of the known names have a value of a form that Claude Code does not document. */
  valuesNotUnderstood: number;
  /** For how many models that are not in the catalog `modelSettings` holds a window. */
  unknownModels: number;
}

/** What the text of a settings file came to. */
export interface FieldsReading {
  /** Whether the text is an object with settings, and whether Claude Code surely takes it for one. */
  file: Extract<SettingsFileState, "doubtful" | "notJson" | "otherShape" | "read">;
  /** What was taken. Unless the file is `read`, it is nothing but the count of what was not understood. */
  fields: AutoCompactFields;
}

/** Checks values from the file, and counts those that have another form than they should. */
class ValueReader {
  /** How many values had another form. */
  notUnderstood = 0;
  /** Whether one of them was a setting, because of which Claude Code can refuse the whole file. */
  hasWrongSetting = false;

  /** Gives a setting if it has the form, and `null` if it is not there or has another one. No part of it is told then. */
  readSetting<Value>(form: z.ZodType<Value>, value: unknown): Value | null {
    if (value === undefined) {
      return null;
    }
    const setting: Value | null = this.read(form, value);
    this.hasWrongSetting ||= setting === null;

    return setting;
  }

  /**
   * Does the same for a variable. Claude Code passes over a text that it cannot use, and an empty one is how a user cancels
   * a variable of the terminal. Anything but a text breaks the form of the setting `env`.
   */
  readVariable<Value>(form: z.ZodType<Value>, value: unknown): Value | null {
    if (typeof value !== "string") {
      return this.readSetting(form, value);
    }

    return value === "" ? null : this.read(form, value);
  }

  private read<Value>(form: z.ZodType<Value>, value: unknown): Value | null {
    const result: z.ZodSafeParseResult<Value> = form.safeParse(value);
    if (!result.success) {
      this.notUnderstood += 1;

      return null;
    }

    return result.data;
  }
}

/**
 * Takes the settings for auto-compact from the text of the settings file, by their names, and drops everything else. The
 * file can hold secrets in any other place, also as a name or under one of these names, so no text of it is handed on, not
 * even in an error.
 */
export function readAutoCompactFields(text: string, catalog: ModelCatalog): FieldsReading {
  const hasByteOrderMark: boolean = text.startsWith(BYTE_ORDER_MARK);
  let content: unknown;
  try {
    content = JSON.parse(hasByteOrderMark ? text.slice(BYTE_ORDER_MARK.length) : text);
  } catch {
    // The error quotes the text.
    return { file: "notJson", fields: NOTHING_SET };
  }
  const settings: z.ZodSafeParseResult<KnownSettings> = SETTINGS.safeParse(content);
  if (!settings.success) {
    return { file: "otherShape", fields: NOTHING_SET };
  }

  const values = new ValueReader();
  const { autoCompactEnabled, autoCompactWindow, modelSettings, env }: KnownSettings = settings.data;
  const fields: Omit<AutoCompactFields, "valuesNotUnderstood"> = {
    isEnabled: values.readSetting(z.boolean(), autoCompactEnabled),
    window: values.readSetting(WINDOW, autoCompactWindow),
    ...readModelSettings(values, modelSettings, catalog),
    variables: readVariables(values, env),
  };
  if (hasByteOrderMark || values.hasWrongSetting) {
    return { file: "doubtful", fields: { ...NOTHING_SET, valuesNotUnderstood: values.notUnderstood } };
  }

  return { file: "read", fields: { ...fields, valuesNotUnderstood: values.notUnderstood } };
}

function readModelSettings(
  values: ValueReader,
  modelSettings: unknown,
  catalog: ModelCatalog,
): Pick<AutoCompactFields, "modelWindows" | "unknownModels"> {
  const modelWindows = new Map<string, number | "auto">();
  let unknownModels = 0;
  const entries: Record<string, unknown> = values.readSetting(z.record(z.string(), z.unknown()), modelSettings) ?? {};
  for (const [name, entry] of Object.entries(entries)) {
    const value: unknown = values.readSetting(MODEL_ENTRY, entry)?.autoCompactWindow;
    const window: number | "auto" | null = values.readSetting(MODEL_WINDOW, value);
    if (window === null) {
      continue;
    }
    const modelId: string | undefined = catalogIdOf(name, catalog);
    if (modelId === undefined) {
      unknownModels += 1;
    } else if (name === modelId || !modelWindows.has(modelId)) {
      // Claude Code writes an entry under the model's own name, so that one counts when there are several.
      modelWindows.set(modelId, window);
    }
  }

  return { modelWindows, unknownModels };
}

function readVariables(values: ValueReader, env: unknown): AutoCompactVariables {
  const variables: KnownVariables = values.readSetting(VARIABLES, env) ?? {};

  return {
    window: values.readVariable(TOKEN_COUNT_WITH_SUFFIX, variables.CLAUDE_CODE_AUTO_COMPACT_WINDOW),
    percentage: values.readVariable(PERCENTAGE, variables.CLAUDE_AUTOCOMPACT_PCT_OVERRIDE),
    isAutoCompactDisabled: values.readVariable(SWITCH, variables.DISABLE_AUTO_COMPACT),
    isCompactDisabled: values.readVariable(SWITCH, variables.DISABLE_COMPACT),
    isExtendedContextDisabled: values.readVariable(SWITCH, variables.CLAUDE_CODE_DISABLE_1M_CONTEXT),
    contextWindow: values.readVariable(TOKEN_COUNT, variables.CLAUDE_CODE_MAX_CONTEXT_TOKENS),
  };
}

/** Finds the ID that the catalog has for a name of a model, which can be an alias and end in a date and in `[1m]`. */
function catalogIdOf(name: string, catalog: ModelCatalog): string | undefined {
  const nameWithoutSuffix: string = name.replace(/\[1m\]$/i, "");

  return findModel(catalog, MODELS_OF_ALIASES.get(nameWithoutSuffix) ?? nameWithoutSuffix)?.id;
}
