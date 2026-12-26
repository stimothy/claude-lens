import { CallCost, callCost, CallPrice, ModelCatalog, priceCall, TokenCounts, UnknownProperty } from "../../../pricing";
import { RecordedCall } from "./recorded-call";

const NO_COST: CallCost = { bite: 0, costInDollars: 0 };

/**
 * What a ledger holds of one call: its tokens, its BITE, its cost and what stands here. There can be very many calls, so it
 * holds only what an answer needs, and nothing in an object of its own.
 */
export interface LedgerCall extends CallCost, TokenCounts {
  /** The key of the agent that made the call. */
  agentKey: number;
  /** When the call was answered, in milliseconds since 1970. */
  time: number;
  /** The ID of the model that answered. */
  model: string;
  /** What about the call has no price, so that its BITE and its cost are 0, or `null` when they are known. */
  unknown: UnknownProperty | null;
  /** Whether its usage had a part that the reader did not know. */
  isInDoubt: boolean;
  /** How many web searches the call made, as far as the transcript says. */
  webSearches: number;
}

/** Prices a call for a ledger. */
export function ledgerCallOf(agentKey: number, call: RecordedCall, catalog: ModelCatalog): LedgerCall {
  const price: CallPrice = priceCall(catalog, call);
  const { bite, costInDollars }: CallCost = price.isKnown ? callCost(call.tokens, price.price) : NO_COST;

  return {
    agentKey,
    time: call.time.getTime(),
    model: call.model,
    uncachedInput: call.tokens.uncachedInput,
    output: call.tokens.output,
    fiveMinuteCacheWrite: call.tokens.fiveMinuteCacheWrite,
    oneHourCacheWrite: call.tokens.oneHourCacheWrite,
    cacheRead: call.tokens.cacheRead,
    bite,
    costInDollars,
    unknown: price.isKnown ? null : price.unknown,
    isInDoubt: call.isInDoubt,
    webSearches: call.webSearches ?? 0,
  };
}
