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
const TOKEN_COUNT: z.ZodType<number> = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().positive());
const TOKEN_COUNT_WITH_SUFFIX: z.ZodType<number> = z
  .string()
  .regex(/^\d+[kM]?$/)
  .transform((text: string): number => parseInt(text, 10) * (TOKENS_PER_SUFFIX[text.slice(-1)] ?? 1))
  .pipe(z.int().positive());
const PERCENTAGE: z.ZodType<number> = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(100));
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
  /** Whether the text is an object with settings. */
  file: Extract<SettingsFileState, "notJson" | "otherShape" | "read">;
  /** What was taken. It is nothing when the text is no such object. */
  fields: AutoCompactFields;
}

/** Checks values from the file, and counts those that have another form than they should. */
class ValueReader {
  /** How many values had another form. */
  notUnderstood = 0;

  /** Gives the value if it has the form, and `null` if it is not there or has another one. No part of it is told then. */
  read<Value>(form: z.ZodType<Value>, value: unknown): Value | null {
    if (value === undefined) {
      return null;
    }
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
  let content: unknown;
  try {
    content = JSON.parse(text);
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
    isEnabled: values.read(z.boolean(), autoCompactEnabled),
    window: values.read(WINDOW, autoCompactWindow),
    ...readModelSettings(values, modelSettings, catalog),
    variables: readVariables(values, env),
  };

  return { file: "read", fields: { ...fields, valuesNotUnderstood: values.notUnderstood } };
}

function readModelSettings(
  values: ValueReader,
  modelSettings: unknown,
  catalog: ModelCatalog,
): Pick<AutoCompactFields, "modelWindows" | "unknownModels"> {
  const modelWindows = new Map<string, number | "auto">();
  let unknownModels = 0;
  const entries: Record<string, unknown> = values.read(z.record(z.string(), z.unknown()), modelSettings) ?? {};
  for (const [name, entry] of Object.entries(entries)) {
    const value: unknown = values.read(MODEL_ENTRY, entry)?.autoCompactWindow;
    if (value === undefined) {
      continue;
    }
    const modelId: string | undefined = catalogIdOf(name, catalog);
    if (modelId === undefined) {
      unknownModels += 1;
      continue;
    }
    const window: number | "auto" | null = values.read(MODEL_WINDOW, value);
    // Claude Code writes an entry under the model's own name, so that one counts when there are several.
    if (window !== null && (name === modelId || !modelWindows.has(modelId))) {
      modelWindows.set(modelId, window);
    }
  }

  return { modelWindows, unknownModels };
}

function readVariables(values: ValueReader, env: unknown): AutoCompactVariables {
  const variables: KnownVariables = values.read(VARIABLES, env) ?? {};

  return {
    window: values.read(TOKEN_COUNT_WITH_SUFFIX, variables.CLAUDE_CODE_AUTO_COMPACT_WINDOW),
    percentage: values.read(PERCENTAGE, variables.CLAUDE_AUTOCOMPACT_PCT_OVERRIDE),
    isAutoCompactDisabled: values.read(SWITCH, variables.DISABLE_AUTO_COMPACT),
    isCompactDisabled: values.read(SWITCH, variables.DISABLE_COMPACT),
    isExtendedContextDisabled: values.read(SWITCH, variables.CLAUDE_CODE_DISABLE_1M_CONTEXT),
    contextWindow: values.read(TOKEN_COUNT, variables.CLAUDE_CODE_MAX_CONTEXT_TOKENS),
  };
}

/** Finds the ID that the catalog has for a name of a model, which can be an alias and end in a date and in `[1m]`. */
function catalogIdOf(name: string, catalog: ModelCatalog): string | undefined {
  const nameWithoutSuffix: string = name.replace(/\[1m\]$/i, "");

  return findModel(catalog, MODELS_OF_ALIASES.get(nameWithoutSuffix) ?? nameWithoutSuffix)?.id;
}
