import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { AutoCompactOverview, HistorySize, ModelAutoCompact, SettingsOverview } from "@claude-lens/contract";

const MODEL: z.ZodType<ModelAutoCompact> = schemaOf<ModelAutoCompact>()(
  z.object({
    id: z.string(),
    name: z.string(),
    hasSuffix: z.boolean(),
    contextWindowInTokens: z.number(),
    windowInTokens: z.number().nullable(),
    source: z.enum(["default", "modelSetting", "notKnown", "off", "setting", "variable"]),
    adjustment: z.enum(["cutToContextWindow", "raisedToSmallest"]).nullable(),
    defaultWindow: z.object({ tokens: z.number(), readOn: z.iso.date() }).nullable(),
    percentageApplies: z.enum(["no", "notKnown", "yes"]).nullable(),
  }),
);
const AUTO_COMPACT: z.ZodType<AutoCompactOverview> = schemaOf<AutoCompactOverview>()(
  z.object({
    file: z.enum(["doubtful", "missing", "notJson", "otherShape", "read", "unreadable"]),
    valuesNotUnderstood: z.number(),
    unknownModels: z.number(),
    turnedOffBy: z.array(z.enum(["autoCompactEnabled", "DISABLE_AUTO_COMPACT", "DISABLE_COMPACT"])),
    isExtendedContextOff: z.boolean(),
    percentageOfWindow: z.number().nullable(),
    assumedContextWindowInTokens: z.number().nullable(),
    models: z.array(MODEL),
  }),
);
const HISTORY: z.ZodType<HistorySize> = schemaOf<HistorySize>()(
  z.object({ databaseInBytes: z.number().nullable(), logInBytes: z.number().nullable() }),
);

/** Checks what the page for the settings shows and does not set. */
export const SETTINGS_OVERVIEW: z.ZodType<SettingsOverview> = schemaOf<SettingsOverview>()(
  z.object({ autoCompact: AUTO_COMPACT, history: HISTORY }),
);
