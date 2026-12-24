import { expect, test } from "vitest";

import { ModelPrice, TokenRatios } from "../model-price";
import { TokenCounts } from "../token-counts";
import { CallPrice, priceCall, PricedCall } from "./call-price";
import { DatedPrice, ModelCatalog, PriceMultipliers } from "./model-catalog";
import { catalogWithPrices, datedPrice, EXAMPLE_MODEL } from "./model-catalog.test-helper";

const NO_TOKENS: TokenCounts = {
  uncachedInput: 0,
  output: 0,
  fiveMinuteCacheWrite: 0,
  oneHourCacheWrite: 0,
  cacheRead: 0,
};

const EVERY_MULTIPLIER: PriceMultipliers = { fastMode: 2, usProcessing: 1.1, batch: 0.5 };

test.each([
  ["just before a new price applies", "2020-03-31T23:59:59.999Z", 4],
  ["at the moment a new price applies", "2020-04-01T00:00:00.000Z", 6],
  ["between two changes", "2020-05-15T12:00:00.000Z", 6],
  ["after the last change", "2021-01-01T00:00:00.000Z", 3],
])("a call %s gets the price of its time", (_when: string, time: string, expectedPrice: number): void => {
  const catalog: ModelCatalog = catalogWithPrices(
    datedPrice(),
    datedPrice({ appliesFrom: new Date("2020-04-01"), baseInputPriceInDollarsPerMillionTokens: 6 }),
    datedPrice({ appliesFrom: new Date("2020-07-01"), baseInputPriceInDollarsPerMillionTokens: 3 }),
  );

  const price: ModelPrice = knownPrice(priceCall(catalog, standardCall({ time: new Date(time) })));

  expect(price.baseInputPriceInDollarsPerMillionTokens).toBe(expectedPrice);
});

test("a call gets the ratios of its time", (): void => {
  const newRatios: TokenRatios = { output: 4, fiveMinuteCacheWrite: 1.5, oneHourCacheWrite: 3, cacheRead: 0.05 };
  const catalog: ModelCatalog = catalogWithPrices(
    datedPrice(),
    datedPrice({ appliesFrom: new Date("2020-04-01"), ratios: newRatios }),
  );

  const price: ModelPrice = knownPrice(priceCall(catalog, standardCall({ time: new Date("2020-04-02") })));

  expect(price.ratios).toEqual(newRatios);
});

test.each([
  ["fast mode", { speed: "fast" }, 8],
  ["processing in the United States", { processingPlace: "us" }, 4.4],
  ["a batch", { serviceTier: "batch" }, 2],
  ["fast mode in the United States", { speed: "fast", processingPlace: "us" }, 8.8],
  ["a batch in the United States", { processingPlace: "us", serviceTier: "batch" }, 2.2],
])(
  "%s changes the base price and leaves the ratios alone",
  (_way: string, way: Partial<PricedCall>, expectedPrice: number): void => {
    const datedPriceWithMultipliers: DatedPrice = datedPrice({ multipliers: EVERY_MULTIPLIER });

    const price: ModelPrice = knownPrice(priceCall(catalogWithPrices(datedPriceWithMultipliers), standardCall(way)));

    expect(price.baseInputPriceInDollarsPerMillionTokens).toBeCloseTo(expectedPrice, 10);
    expect(price.ratios).toEqual(datedPriceWithMultipliers.ratios);
  },
);

test.each([
  ["up to the limit", 40_000, 4],
  ["above the limit", 40_001, 20],
])(
  "a prompt %s, its cached tokens included, decides the base price",
  (_length: string, cacheRead: number, expectedPrice: number): void => {
    const catalog: ModelCatalog = catalogWithLargePromptPrice();
    const tokens: TokenCounts = {
      uncachedInput: 10_000,
      output: 5000,
      fiveMinuteCacheWrite: 20_000,
      oneHourCacheWrite: 30_000,
      cacheRead,
    };

    const price: ModelPrice = knownPrice(priceCall(catalog, standardCall({ tokens })));

    expect(price.baseInputPriceInDollarsPerMillionTokens).toBe(expectedPrice);
  },
);

test("a multiplier also applies to the higher price of a large prompt", (): void => {
  const call: PricedCall = standardCall({ processingPlace: "us", tokens: { ...NO_TOKENS, uncachedInput: 100_001 } });

  const price: ModelPrice = knownPrice(priceCall(catalogWithLargePromptPrice(), call));

  expect(price.baseInputPriceInDollarsPerMillionTokens).toBeCloseTo(22, 10);
});

test("an ID that ends in a date is priced as the model it is a version of", (): void => {
  const call: PricedCall = standardCall({ model: `${EXAMPLE_MODEL}-20200131` });

  const price: CallPrice = priceCall(catalogWithPrices(datedPrice()), call);

  expect(price.isKnown).toBe(true);
});

test.each(["claude-example-2", `${EXAMPLE_MODEL}-1`, `provider.${EXAMPLE_MODEL}`, "claude-example"])(
  "the model %s, which the catalog does not hold, is reported",
  (model: string): void => {
    const price: CallPrice = priceCall(catalogWithPrices(datedPrice()), standardCall({ model }));

    expect(price).toEqual({ isKnown: false, unknown: "model" });
  },
);

test("a call that says nothing about what its model does not offer gets the standard price", (): void => {
  const call: PricedCall = standardCall({ speed: null, processingPlace: null, serviceTier: null });

  const price: ModelPrice = knownPrice(priceCall(catalogWithPrices(datedPrice()), call));

  expect(price.baseInputPriceInDollarsPerMillionTokens).toBe(4);
});

test.each([
  ["speed", { speed: null }],
  ["speed", { speed: "faster" }],
  ["processingPlace", { processingPlace: null }],
  ["processingPlace", { processingPlace: "moon" }],
  ["serviceTier", { serviceTier: null }],
  ["serviceTier", { serviceTier: "priority" }],
  ["serviceTier", { speed: "fast", serviceTier: "batch" }],
])(
  "an unknown %s is reported for a model that offers a choice: %o",
  (unknown: string, way: Partial<PricedCall>): void => {
    const catalog: ModelCatalog = catalogWithPrices(datedPrice({ multipliers: EVERY_MULTIPLIER }));

    const price: CallPrice = priceCall(catalog, standardCall(way));

    expect(price).toEqual({ isKnown: false, unknown });
  },
);

test.each([
  ["speed", { speed: "fast" }],
  ["speed", { speed: "faster" }],
  ["processingPlace", { processingPlace: "us" }],
  ["serviceTier", { serviceTier: "batch" }],
  ["serviceTier", { serviceTier: "priority" }],
])("a %s that the model does not offer is reported: %o", (unknown: string, way: Partial<PricedCall>): void => {
  const price: CallPrice = priceCall(catalogWithPrices(datedPrice()), standardCall(way));

  expect(price).toEqual({ isKnown: false, unknown });
});

test("a place that the catalog does not know leaves the price alone where the model offers no choice", (): void => {
  const call: PricedCall = standardCall({ processingPlace: "moon" });

  const price: ModelPrice = knownPrice(priceCall(catalogWithPrices(datedPrice()), call));

  expect(price.baseInputPriceInDollarsPerMillionTokens).toBe(4);
});

function standardCall(changes: Partial<PricedCall> = {}): PricedCall {
  return {
    model: EXAMPLE_MODEL,
    time: new Date("2020-01-15"),
    tokens: NO_TOKENS,
    speed: "standard",
    processingPlace: "global",
    serviceTier: "standard",
    ...changes,
  };
}

function catalogWithLargePromptPrice(): ModelCatalog {
  return catalogWithPrices(
    datedPrice({
      largePrompt: { abovePromptTokens: 100_000, baseInputPriceInDollarsPerMillionTokens: 20 },
      multipliers: EVERY_MULTIPLIER,
    }),
  );
}

function knownPrice(price: CallPrice): ModelPrice {
  if (!price.isKnown) {
    throw new Error(`The call has no price, because its ${price.unknown} is unknown.`);
  }

  return price.price;
}
