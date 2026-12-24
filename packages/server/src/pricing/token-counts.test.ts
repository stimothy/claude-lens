import { expect, test } from "vitest";

import { promptTokens, TokenCounts } from "./token-counts";

test("the prompt of a call is all of its input, cached or not, and none of its output", (): void => {
  const tokens: TokenCounts = {
    uncachedInput: 1,
    output: 20,
    fiveMinuteCacheWrite: 300,
    oneHourCacheWrite: 4000,
    cacheRead: 50_000,
  };

  const prompt: number = promptTokens(tokens);

  expect(prompt).toBe(54_301);
});
