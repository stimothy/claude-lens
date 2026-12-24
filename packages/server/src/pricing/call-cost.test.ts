import { expect, test } from "vitest";

import { CallCost, callCost } from "./call-cost";
import { ModelPrice, TokenRatios } from "./model-price";
import { TokenCounts } from "./token-counts";

const TOKENS: TokenCounts = {
  uncachedInput: 1000,
  output: 300,
  fiveMinuteCacheWrite: 400,
  oneHourCacheWrite: 100,
  cacheRead: 8000,
};

const RATIOS: TokenRatios = { output: 5, fiveMinuteCacheWrite: 1.25, oneHourCacheWrite: 2, cacheRead: 0.05 };

test("the BITE of a call adds up its tokens, each kind weighted by its own ratio", (): void => {
  const price: ModelPrice = { baseInputPriceInDollarsPerMillionTokens: 4, ratios: RATIOS };

  const cost: CallCost = callCost(TOKENS, price);

  expect(cost.bite).toBeCloseTo(1000 + 1500 + 500 + 200 + 400);
});

test("the BITE and the cost of a call follow its own tokens and the price of its own model", (): void => {
  const tokens: TokenCounts = {
    uncachedInput: 2000,
    output: 100,
    fiveMinuteCacheWrite: 200,
    oneHourCacheWrite: 300,
    cacheRead: 5000,
  };
  const price: ModelPrice = {
    baseInputPriceInDollarsPerMillionTokens: 10,
    ratios: { output: 4, fiveMinuteCacheWrite: 1.5, oneHourCacheWrite: 3, cacheRead: 0.1 },
  };

  const cost: CallCost = callCost(tokens, price);

  expect(cost.bite).toBeCloseTo(2000 + 400 + 300 + 900 + 500);
  expect(cost.costInDollars).toBeCloseTo(0.041, 10);
});

test("the cost of a call is its BITE multiplied by the base input price", (): void => {
  const price: ModelPrice = { baseInputPriceInDollarsPerMillionTokens: 4, ratios: RATIOS };

  const cost: CallCost = callCost(TOKENS, price);

  expect(cost.costInDollars).toBeCloseTo(0.0144, 10);
});
