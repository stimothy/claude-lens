import { EXAMPLE_MODEL } from "../../../pricing/catalog/model-catalog.test-helper";
import { LedgerCall } from "./ledger-call";

/** A call of 100 tokens of uncached input in a ledger, whose BITE is 100, unless a test says otherwise. */
export function aLedgerCall(changes: Partial<LedgerCall> = {}): LedgerCall {
  return {
    agentKey: 1,
    time: 1000,
    model: EXAMPLE_MODEL,
    uncachedInput: 100,
    output: 0,
    fiveMinuteCacheWrite: 0,
    oneHourCacheWrite: 0,
    cacheRead: 0,
    bite: 100,
    costInDollars: 0.5,
    unknown: null,
    isInDoubt: false,
    webSearches: 0,
    ...changes,
  };
}
