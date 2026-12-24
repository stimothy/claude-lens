import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, COUNT, missingFields, OPTIONAL_COUNT, RawRow } from "../raw-row";
import { isShortName, isWithheld, shortNameOrWithheld } from "../row-name";
import { StandaloneFactReading } from "../row-reading";
import { ModelCostTotal } from "./session-facts";

const COST_TOTAL_FIELDS: KnownFields = knownByName(
  "hasUnknownModelCost",
  "sessionId",
  "startTime",
  "totalAPIDuration",
  "totalAPIDurationWithoutRetries",
  "totalCostUSD",
  "totalDuration",
  "totalLinesAdded",
  "totalLinesRemoved",
  "totalToolDuration",
  "type",
);
const MODEL_FIELDS: KnownFields = knownByName(
  "cacheCreationEphemeral1hInputTokens",
  "cacheCreationEphemeral5mInputTokens",
  "cacheCreationInputTokens",
  "cacheReadInputTokens",
  "costUSD",
  "inputTokens",
  "outputTokens",
  "thinkingTokens",
  "webSearchRequests",
);

const REPORTED_WHEN_MISSING = ["startTime", "hasUnknownModelCost"] as const;
const REPORTED_WHEN_MISSING_FROM_A_MODEL = ["thinkingTokens", "webSearchRequests"] as const;

const LATEST_TIME_OF_A_DATE = 8.64e15;

const DOLLARS: z.ZodType<number> = z.number().nonnegative();

const MODEL_USAGE: z.ZodType<ModelUsage> = z
  .object({
    inputTokens: COUNT,
    outputTokens: COUNT,
    cacheReadInputTokens: COUNT,
    cacheCreationInputTokens: COUNT,
    cacheCreationEphemeral5mInputTokens: COUNT,
    cacheCreationEphemeral1hInputTokens: COUNT,
    costUSD: DOLLARS,
    thinkingTokens: OPTIONAL_COUNT,
    webSearchRequests: OPTIONAL_COUNT,
  })
  .superRefine((usage: ModelUsage, check: z.RefinementCtx<ModelUsage>): void => {
    const cacheWrites: number = usage.cacheCreationEphemeral5mInputTokens + usage.cacheCreationEphemeral1hInputTokens;
    if (cacheWrites !== usage.cacheCreationInputTokens) {
      check.addIssue({ code: "custom", path: ["cacheCreationInputTokens"] });
    }
  });

const COST_TOTAL_ROW: z.ZodType<CostTotalRow> = z.object({
  sessionId: z.string(),
  startTime: z.int().nonnegative().max(LATEST_TIME_OF_A_DATE).nullable().default(null),
  totalCostUSD: DOLLARS,
  hasUnknownModelCost: z.boolean().nullable().default(null),
  modelUsage: z.record(z.string(), MODEL_USAGE),
});

interface ModelUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  cacheCreationEphemeral5mInputTokens: number;
  cacheCreationEphemeral1hInputTokens: number;
  costUSD: number;
  thinkingTokens: number | null;
  webSearchRequests: number | null;
}

interface CostTotalRow {
  sessionId: string;
  startTime: number | null;
  totalCostUSD: number;
  hasUnknownModelCost: boolean | null;
  modelUsage: Record<string, ModelUsage>;
}

/**
 * Reads the row in which Claude Code keeps what the session has cost so far.
 *
 * @throws {@link UnreadableRowError} if a cost or a token count is missing, if the cache writes of a model do not add up,
 * or if any field is malformed.
 */
export function readCostTotalRow(row: RawRow): StandaloneFactReading {
  const total: CostTotalRow = checkedRow(row, COST_TOTAL_ROW);
  const models: [string, ModelUsage][] = Object.entries(total.modelUsage);
  const knownFields: KnownFields = {
    ...COST_TOTAL_FIELDS,
    modelUsage: Object.fromEntries(
      models.map(([model]: [string, ModelUsage]): [string, KnownFields] => [model, MODEL_FIELDS]),
    ),
  };

  return {
    outcome: "fact",
    fact: {
      kind: "costTotal",
      sessionId: total.sessionId,
      countedSince: total.startTime === null ? null : new Date(total.startTime),
      costInDollars: total.totalCostUSD,
      isCostIncomplete: total.hasUnknownModelCost,
      models: models.map(modelCostTotal),
    },
    context: null,
    unknownParts: [
      ...missingFields(total, REPORTED_WHEN_MISSING),
      ...new Set(models.flatMap(unknownPartsOfModel)),
      ...unknownFields(row, knownFields),
    ],
  };
}

function modelCostTotal([model, usage]: [string, ModelUsage]): ModelCostTotal {
  return {
    model: isShortName(model) ? model : null,
    tokens: {
      uncachedInput: usage.inputTokens,
      output: usage.outputTokens,
      fiveMinuteCacheWrite: usage.cacheCreationEphemeral5mInputTokens,
      oneHourCacheWrite: usage.cacheCreationEphemeral1hInputTokens,
      cacheRead: usage.cacheReadInputTokens,
    },
    thinkingTokens: usage.thinkingTokens,
    webSearches: usage.webSearchRequests,
    costInDollars: usage.costUSD,
  };
}

function unknownPartsOfModel([model, usage]: [string, ModelUsage]): string[] {
  const safeName: string = shortNameOrWithheld(model);

  return [
    // Two models could share the marker, so the figures would no longer say whose they are.
    ...(isWithheld(safeName) ? [`modelUsage.${safeName}`] : []),
    ...missingFields(usage, REPORTED_WHEN_MISSING_FROM_A_MODEL).map(
      (name: string): string => `modelUsage.${safeName}.${name}`,
    ),
  ];
}
