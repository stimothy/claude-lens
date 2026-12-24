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

test("a model with cheaper cache reads gives the same tokens a lower BITE", (): void => {
  const price: ModelPrice = {
    baseInputPriceInDollarsPerMillionTokens: 4,
    ratios: { ...RATIOS, cacheRead: 0.025 },
  };

  const cost: CallCost = callCost(TOKENS, price);

  expect(cost.bite).toBeCloseTo(1000 + 1500 + 500 + 200 + 200);
});

test("the cost of a call is its BITE multiplied by the base input price", (): void => {
  const price: ModelPrice = { baseInputPriceInDollarsPerMillionTokens: 4, ratios: RATIOS };

  const cost: CallCost = callCost(TOKENS, price);

  expect(cost.costInDollars).toBeCloseTo(0.0144, 10);
});
