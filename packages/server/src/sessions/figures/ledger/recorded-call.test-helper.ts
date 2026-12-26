import { ModelCatalog } from "../../../pricing";
import { catalogWithPrices, datedPrice, EXAMPLE_MODEL } from "../../../pricing/catalog/model-catalog.test-helper";
import { RecordedCall } from "./recorded-call";

/** Prices one model at 4 dollars a million tokens, and a fast call of it at twice that. */
export const CATALOG: ModelCatalog = catalogWithPrices(datedPrice({ multipliers: { fastMode: 2 } }));

/** A call of 100 tokens of uncached input, whose BITE is 100, unless a test says otherwise. */
export function aRecordedCall(changes: Partial<RecordedCall> = {}): RecordedCall {
  return {
    model: EXAMPLE_MODEL,
    time: new Date(1000),
    tokens: { uncachedInput: 100, output: 0, fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0, cacheRead: 0 },
    speed: "standard",
    processingPlace: "global",
    serviceTier: "standard",
    webSearches: 0,
    isInDoubt: false,
    ...changes,
  };
}
