import { expect, test } from "vitest";

import { TokenRatios } from "../model-price";
import { InvalidModelCatalogError } from "./invalid-model-catalog-error";
import { LargePromptPrice, ModelCatalog } from "./model-catalog";
import { parseModelCatalog } from "./parse-model-catalog";

const RATIOS: TokenRatios = { output: 5, fiveMinuteCacheWrite: 1.25, oneHourCacheWrite: 2, cacheRead: 0.1 };
const LARGE_PROMPT: LargePromptPrice = {
  abovePromptTokens: 100_000,
  baseInputPriceInDollarsPerMillionTokens: 20,
};
const CLAUDE_CODE: Record<string, unknown> = {
  readOn: "2020-06-02",
  defaultAutoCompactWindowInTokens: 150_000,
  contextWindowWithoutSuffixInTokens: 180_000,
};
// A price and a model as the file has them, before anything has checked them.
const PRICE: Record<string, unknown> = {
  appliesFrom: null,
  baseInputPriceInDollarsPerMillionTokens: 4,
  largePrompt: LARGE_PROMPT,
  ratios: RATIOS,
  multipliers: { fastMode: 2 },
};
const MODEL: Record<string, unknown> = {
  id: "claude-example-1",
  name: "Example 1",
  contextWindowInTokens: 200_000,
  claudeCode: CLAUDE_CODE,
  prices: [PRICE],
};

test("the content of a catalog file becomes a catalog whose dates start at midnight UTC", (): void => {
  const content: unknown = catalogContent({ ...MODEL, prices: [PRICE, { ...PRICE, appliesFrom: "2020-04-01" }] });

  const catalog: ModelCatalog = parseModelCatalog(content);

  expect(catalog).toEqual({
    source: "https://example.com/prices",
    readOn: new Date("2020-06-01T00:00:00.000Z"),
    models: [
      {
        ...MODEL,
        claudeCode: { ...CLAUDE_CODE, readOn: new Date("2020-06-02T00:00:00.000Z") },
        prices: [PRICE, { ...PRICE, appliesFrom: new Date("2020-04-01T00:00:00.000Z") }],
      },
    ],
  });
});

test.each([
  ["has a property that no catalog has", { ...catalogContent(MODEL), currency: "dollars" }],
  ["holds no models", catalogContent()],
  ["holds an ID twice", catalogContent(MODEL, MODEL)],
  ["holds an ID that ends in a date", catalogContent({ ...MODEL, id: "claude-example-1-20200131" })],
  ["has a model without a price", catalogContent({ ...MODEL, prices: [] })],
  ["dates the first price", contentWithPrices({ ...PRICE, appliesFrom: "2020-04-01" })],
  ["leaves the date of a later price open", contentWithPrices(PRICE, PRICE)],
  ["has a day that does not exist", contentWithPrices(PRICE, { ...PRICE, appliesFrom: "2020-02-30" })],
  [
    "has two prices from the same day",
    contentWithPrices(PRICE, { ...PRICE, appliesFrom: "2020-04-01" }, { ...PRICE, appliesFrom: "2020-04-01" }),
  ],
  [
    "has a newer price before an older one",
    contentWithPrices(PRICE, { ...PRICE, appliesFrom: "2020-04-02" }, { ...PRICE, appliesFrom: "2020-04-01" }),
  ],
  ["has a price of zero", contentWithPrices({ ...PRICE, baseInputPriceInDollarsPerMillionTokens: 0 })],
  [
    "has a limit of zero tokens",
    contentWithPrices({ ...PRICE, largePrompt: { ...LARGE_PROMPT, abovePromptTokens: 0 } }),
  ],
  ["has a ratio below zero", contentWithPrices({ ...PRICE, ratios: { ...RATIOS, cacheRead: -0.1 } })],
  ["has a multiplier of zero", contentWithPrices({ ...PRICE, multipliers: { fastMode: 0 } })],
  ["lacks a ratio", contentWithPrices({ ...PRICE, ratios: { output: 5 } })],
  ["misspells a property that may be missing", contentWithPrices({ ...PRICE, largePromt: LARGE_PROMPT })],
  ["misspells a multiplier", contentWithPrices({ ...PRICE, multipliers: { fastmode: 2 } })],
  ["says nothing of the day on which a figure of Claude Code was read", contentWithClaudeCode({ readOn: undefined })],
  ["misspells a figure of Claude Code", contentWithClaudeCode({ defaultWindowInTokens: 150_000 })],
  [
    "lets Claude Code compact beyond what it uses of the context window",
    contentWithClaudeCode({ defaultAutoCompactWindowInTokens: 180_001 }),
  ],
  [
    "gives a model a larger context window in Claude Code than it has",
    contentWithClaudeCode({ contextWindowWithoutSuffixInTokens: 200_001 }),
  ],
  ["has text for a number", catalogContent({ ...MODEL, contextWindowInTokens: "200000" })],
])("a catalog file that %s is refused", (_mistake: string, content: unknown): void => {
  expect((): ModelCatalog => parseModelCatalog(content)).toThrow(InvalidModelCatalogError);
});

test("the error names the place of the mistake", (): void => {
  const content: unknown = contentWithPrices(PRICE, { ...PRICE, appliesFrom: "soon" });

  expect((): ModelCatalog => parseModelCatalog(content)).toThrow("models[0].prices[1].appliesFrom");
});

function catalogContent(...models: unknown[]): Record<string, unknown> {
  return { source: "https://example.com/prices", readOn: "2020-06-01", models };
}

function contentWithPrices(...prices: unknown[]): unknown {
  return catalogContent({ ...MODEL, prices });
}

function contentWithClaudeCode(changes: Record<string, unknown>): unknown {
  return catalogContent({ ...MODEL, claudeCode: { ...CLAUDE_CODE, ...changes } });
}
