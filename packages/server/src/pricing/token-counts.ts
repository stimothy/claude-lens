/** The tokens of one API call, split by what they are billed as. No token is counted under two kinds. */
export interface TokenCounts {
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
