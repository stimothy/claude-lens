import { ModelPrice, TokenRatios } from "./model-price";
import { TokenCounts } from "./token-counts";

const TOKENS_PER_PRICE_UNIT = 1_000_000;

/** What one API call used, as a figure that compares calls across models and as money. */
export interface CallCost {
  /** The Base Input Token Equivalent: how many tokens of uncached input would have cost the same. */
  bite: number;
  /** What the tokens cost. Charges that come without tokens, such as for a web search, are not in it. */
  costInDollars: number;
}

/** Works out the BITE of an API call and, from it, what the call's tokens cost. */
export function callCost(tokens: TokenCounts, price: ModelPrice): CallCost {
  const bite: number = baseInputTokenEquivalent(tokens, price.ratios);

  return { bite, costInDollars: (bite * price.baseInputPriceInDollarsPerMillionTokens) / TOKENS_PER_PRICE_UNIT };
}

function baseInputTokenEquivalent(tokens: TokenCounts, ratios: TokenRatios): number {
  return (
    tokens.uncachedInput +
    tokens.output * ratios.output +
    tokens.fiveMinuteCacheWrite * ratios.fiveMinuteCacheWrite +
    tokens.oneHourCacheWrite * ratios.oneHourCacheWrite +
    tokens.cacheRead * ratios.cacheRead
  );
}
