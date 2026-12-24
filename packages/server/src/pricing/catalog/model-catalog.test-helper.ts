import { CatalogModel, DatedPrice, ModelCatalog } from "./model-catalog";

/** The ID of the one model that the made-up catalog holds. */
export const EXAMPLE_MODEL = "claude-example-1";

/** Makes up a catalog whose only model has these prices. */
export function catalogWithPrices(...prices: DatedPrice[]): ModelCatalog {
  const model: CatalogModel = { id: EXAMPLE_MODEL, name: "Example 1", contextWindowInTokens: 200_000, prices };

  return { source: "https://example.com/prices", readOn: new Date("2020-06-01"), models: [model] };
}

/** Makes up a price of 4 dollars that has always applied and has no multipliers, except for what a test sets itself. */
export function datedPrice(changes: Partial<DatedPrice> = {}): DatedPrice {
  return {
    appliesFrom: null,
    baseInputPriceInDollarsPerMillionTokens: 4,
    ratios: { output: 5, fiveMinuteCacheWrite: 1.25, oneHourCacheWrite: 2, cacheRead: 0.1 },
    multipliers: {},
    ...changes,
  };
}
