/** The tokens of one call or of several together, split by what they are billed as. No token is counted under two kinds. */
export interface TokenUsage {
  /** Input that was neither read from the cache nor written to it. */
  uncachedInput: number;
  /** Everything the model wrote, its thinking included. */
  output: number;
  /** Input written to the cache to be kept for 5 minutes. */
  fiveMinuteCacheWrite: number;
  /** Input written to the cache to be kept for 1 hour. */
  oneHourCacheWrite: number;
  /** Input that was already in the cache. */
  cacheRead: number;
}

/** How many calls have no sure price. They stand beside the figures so that a page can say how far these can be trusted. */
export interface PriceDoubts {
  /** Calls whose price is not known. They count among the calls and the tokens, and add nothing to the BITE and the cost. */
  callsWithoutPrice: number;
  /**
   * Calls whose usage has a part that the reader does not know. Those that have a price are priced from the parts that it
   * knows. A call can count here and among those without a price.
   */
  callsInDoubt: number;
}

/** What all calls of a session have used so far, those of its agents included. */
export interface SessionUsage extends PriceDoubts {
  /** The Base Input Token Equivalent: how many tokens of uncached input would have cost the same. */
  bite: number;
  /** What the tokens cost. Charges that come without tokens, such as for a web search, are not in it. */
  costInDollars: number;
  /** The tokens of all calls. */
  tokens: TokenUsage;
  /** How many web searches the calls made, as far as the transcripts say. */
  webSearches: number;
}
