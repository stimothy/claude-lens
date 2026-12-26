import { expect, test } from "vitest";

import { CATALOG, aRecordedCall } from "./ledger/recorded-call.test-helper";
import { CallFigure, modelOf, UsageCounter } from "./usage-counter";
import { SessionModel } from "@claude-lens/contract";

const COST: CallFigure = { isKnown: true, cost: { bite: 100, costInDollars: 0.5 } };

test("a session without calls has used nothing", (): void => {
  const usage = new UsageCounter(CATALOG);

  expect(usage.soFar()).toEqual({
    calls: 0,
    models: [],
    usage: {
      bite: 0,
      costInDollars: 0,
      tokens: { uncachedInput: 0, output: 0, fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0, cacheRead: 0 },
      webSearches: 0,
      callsWithoutPrice: 0,
      callsInDoubt: 0,
    },
    missingPrices: [],
  });
});

test("the calls of a session are added up, each kind of token on its own", (): void => {
  const usage = new UsageCounter(CATALOG);

  usage.add(aRecordedCall({ tokens: tokens(1), webSearches: 2 }), COST);
  usage.add(aRecordedCall({ tokens: tokens(10), webSearches: null, isInDoubt: true }), COST);

  expect(usage.soFar()).toMatchObject({
    calls: 2,
    usage: {
      bite: 200,
      costInDollars: 1,
      tokens: { uncachedInput: 11, output: 22, fiveMinuteCacheWrite: 33, oneHourCacheWrite: 44, cacheRead: 55 },
      webSearches: 2,
      callsWithoutPrice: 0,
      callsInDoubt: 1,
    },
  });
});

test("a call without a price counts with its tokens, and is said to have none", (): void => {
  const usage = new UsageCounter(CATALOG);

  usage.add(aRecordedCall(), COST);
  usage.add(aRecordedCall({ webSearches: 3, isInDoubt: true }), { isKnown: false, unknown: "serviceTier" });
  usage.add(aRecordedCall(), { isKnown: false, unknown: "model" });
  usage.add(aRecordedCall(), { isKnown: false, unknown: "model" });

  expect(usage.soFar()).toMatchObject({
    calls: 4,
    usage: {
      bite: 100,
      costInDollars: 0.5,
      tokens: { uncachedInput: 400 },
      webSearches: 3,
      callsWithoutPrice: 3,
      callsInDoubt: 1,
    },
    missingPrices: [
      { unknown: "model", calls: 2 },
      { unknown: "serviceTier", calls: 1 },
    ],
  });
});

test("the model with the most calls comes first, and equal ones in the order of their IDs", (): void => {
  const usage = new UsageCounter(CATALOG);

  for (const model of ["model-c", "model-b", "model-a", "model-c"]) {
    usage.add(aRecordedCall({ model }), COST);
  }

  expect(usage.soFar().models.map(({ id }: SessionModel): string => id)).toEqual(["model-c", "model-a", "model-b"]);
});

test.each([
  ["claude-example-1", "Example 1"],
  ["claude-example-1-20260115", "Example 1"],
  ["claude-unknown-1", null],
])("the model %s is called %s", (id: string, name: string | null): void => {
  const model: SessionModel = modelOf(id, CATALOG);

  expect(model).toEqual({ id, name });
});

function tokens(count: number): ReturnType<typeof aRecordedCall>["tokens"] {
  return {
    uncachedInput: count,
    output: 2 * count,
    fiveMinuteCacheWrite: 3 * count,
    oneHourCacheWrite: 4 * count,
    cacheRead: 5 * count,
  };
}
