import { z } from "zod";

import { InvalidModelCatalogError } from "./invalid-model-catalog-error";
import { CatalogModel, ClaudeCodeFigures, DatedPrice, ModelCatalog, undatedModelId } from "./model-catalog";

// JavaScript reads a date without a time as midnight UTC.
const DAY: z.ZodType<Date> = z.iso.date().transform((day: string): Date => new Date(day));

const DATED_PRICE: z.ZodType<DatedPrice> = z.strictObject({
  appliesFrom: DAY.nullable(),
  baseInputPriceInDollarsPerMillionTokens: z.number().positive(),
  largePrompt: z
    .strictObject({
      abovePromptTokens: z.int().positive(),
      baseInputPriceInDollarsPerMillionTokens: z.number().positive(),
    })
    .optional(),
  ratios: z.strictObject({
    output: z.number().positive(),
    fiveMinuteCacheWrite: z.number().positive(),
    oneHourCacheWrite: z.number().positive(),
    cacheRead: z.number().positive(),
  }),
  multipliers: z.strictObject({
    fastMode: z.number().positive().optional(),
    usProcessing: z.number().positive().optional(),
    batch: z.number().positive().optional(),
  }),
});

const CLAUDE_CODE_FIGURES: z.ZodType<ClaudeCodeFigures> = z.strictObject({
  readOn: DAY,
  defaultAutoCompactWindowInTokens: z.int().positive(),
  contextWindowWithoutSuffixInTokens: z.int().positive().optional(),
});

const CATALOG_MODEL: z.ZodType<CatalogModel> = z
  .strictObject({
    id: z.string().refine(isUndated, "Leave out the date at the end of the ID."),
    name: z.string().min(1),
    contextWindowInTokens: z.int().positive(),
    claudeCode: CLAUDE_CODE_FIGURES.optional(),
    prices: z
      .array(DATED_PRICE)
      .min(1)
      .refine(areInOrder, "Give the first price no date, and every later price a later date than the one before it."),
  })
  .refine(fitsItsContextWindow, "Give Claude Code no larger window than the model has.");

const MODEL_CATALOG: z.ZodType<ModelCatalog> = z.strictObject({
  source: z.url(),
  readOn: DAY,
  models: z.array(CATALOG_MODEL).min(1).refine(haveDifferentIds, "List every model only once."),
});

/**
 * Turns the content of a catalog file into a catalog, and holds it to the rules that the lookup of a price relies on.
 *
 * @throws {@link InvalidModelCatalogError} if the content breaks one of these rules.
 */
export function parseModelCatalog(content: unknown): ModelCatalog {
  const result: z.ZodSafeParseResult<ModelCatalog> = MODEL_CATALOG.safeParse(content);
  if (!result.success) {
    throw new InvalidModelCatalogError(z.prettifyError(result.error), { cause: result.error });
  }

  return result.data;
}

function isUndated(modelId: string): boolean {
  return undatedModelId(modelId) === modelId;
}

function fitsItsContextWindow({ contextWindowInTokens, claudeCode }: CatalogModel): boolean {
  if (claudeCode === undefined) {
    return true;
  }
  const usedWindow: number = claudeCode.contextWindowWithoutSuffixInTokens ?? contextWindowInTokens;

  return usedWindow <= contextWindowInTokens && claudeCode.defaultAutoCompactWindowInTokens <= usedWindow;
}

function areInOrder(prices: DatedPrice[]): boolean {
  return prices.every((price: DatedPrice, index: number): boolean => {
    const previous: DatedPrice | undefined = prices[index - 1];
    if (previous === undefined || price.appliesFrom === null) {
      return previous === undefined && price.appliesFrom === null;
    }

    return previous.appliesFrom === null || previous.appliesFrom < price.appliesFrom;
  });
}

function haveDifferentIds(models: CatalogModel[]): boolean {
  return new Set<string>(models.map((model: CatalogModel): string => model.id)).size === models.length;
}
