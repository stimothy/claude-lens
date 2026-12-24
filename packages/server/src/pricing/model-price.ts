/**
 * What a token of each kind costs relative to the model's base input price.
 *
 * Uncached input is not listed, because it is what the others are measured against: its ratio is always 1.
 */
export interface TokenRatios {
  /** The ratio of a token the model writes. */
  output: number;
  /** The ratio of a token written to the cache for 5 minutes. */
  fiveMinuteCacheWrite: number;
  /** The ratio of a token written to the cache for 1 hour. */
  oneHourCacheWrite: number;
  /** The ratio of a token read from the cache. */
  cacheRead: number;
}

/** What a model charges for its tokens at the time of a call. */
export interface ModelPrice {
  /** The price of a million tokens of uncached input, the unit in which Claude's prices are published. */
  baseInputPriceInDollarsPerMillionTokens: number;
  /** How the prices of the other kinds of token follow from the base input price. */
  ratios: TokenRatios;
}
