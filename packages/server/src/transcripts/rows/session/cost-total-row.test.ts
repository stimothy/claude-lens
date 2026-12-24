import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { costTotalRow, MadeUpRow, modelUsage, rowLine, SESSION_ID } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("the total of a session says what it cost and what each model used", (): void => {
  const row: MadeUpRow = costTotalRow({
    startTime: 1768472100250,
    totalCostUSD: 3.5,
    hasUnknownModelCost: true,
    modelUsage: {
      "claude-example-7": {
        inputTokens: 11,
        outputTokens: 22,
        thinkingTokens: 9,
        cacheReadInputTokens: 33,
        cacheCreationInputTokens: 99,
        cacheCreationEphemeral5mInputTokens: 44,
        cacheCreationEphemeral1hInputTokens: 55,
        webSearchRequests: 3,
        costUSD: 3.25,
      },
      "claude-example-8": modelUsage({ costUSD: 0.25 }),
    },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", context: null, unknownParts: [] });
  expect(reading).toMatchObject({ fact: { models: [{}, { model: "claude-example-8", costInDollars: 0.25 }] } });
  expect(reading).toMatchObject({
    fact: {
      kind: "costTotal",
      sessionId: SESSION_ID,
      countedSince: new Date(1768472100250),
      costInDollars: 3.5,
      isCostIncomplete: true,
    },
  });
  expect(reading).toHaveProperty("fact.models.0", {
    model: "claude-example-7",
    tokens: { uncachedInput: 11, output: 22, fiveMinuteCacheWrite: 44, oneHourCacheWrite: 55, cacheRead: 33 },
    thinkingTokens: 9,
    webSearches: 3,
    costInDollars: 3.25,
  });
});

test("a session that has used no model yet has cost nothing", (): void => {
  const row: MadeUpRow = costTotalRow({ totalCostUSD: 0, modelUsage: {} });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { costInDollars: 0, models: [] }, unknownParts: [] });
});

test.each([undefined, null])(
  "a total whose start, thinking, web searches and completeness are %s is read, and each is reported once a model",
  (nothing: undefined | null): void => {
    const usage: MadeUpRow = modelUsage({ thinkingTokens: nothing, webSearchRequests: nothing });
    const row: MadeUpRow = costTotalRow({
      startTime: nothing,
      hasUnknownModelCost: nothing,
      modelUsage: { rye: usage },
    });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { countedSince: null, isCostIncomplete: null, models: [{ thinkingTokens: null, webSearches: null }] },
      unknownParts: [
        "startTime",
        "hasUnknownModelCost",
        "modelUsage.rye.thinkingTokens",
        "modelUsage.rye.webSearchRequests",
      ],
    });
  },
);

test("models whose names look like none are withheld and reported, and their figures stay", (): void => {
  const row: MadeUpRow = costTotalRow({ modelUsage: { "SECRET 1": modelUsage(), "SECRET 2": modelUsage() } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: {
      models: [
        { model: "<withheld>", costInDollars: 1.25 },
        { model: "<withheld>", costInDollars: 1.25 },
      ],
    },
    unknownParts: ["modelUsage.<withheld>"],
  });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("unknown fields of a total and of its models are reported by their path", (): void => {
  const row: MadeUpRow = costTotalRow({ ovenLight: "on", modelUsage: { rye: modelUsage({ crust: 1 }) } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["modelUsage.rye.crust", "ovenLight"] });
});

test.each([499, 501])(
  "a total is refused when the cache writes of a model add up to 500 and not to %i",
  (cacheCreationInputTokens: number): void => {
    const line: string = rowLine(costTotalRow({ modelUsage: { rye: modelUsage({ cacheCreationInputTokens }) } }));

    expect((): RowReading => readRow(line)).toThrow(
      new UnreadableRowError("cost-state", ["modelUsage.rye.cacheCreationInputTokens"]),
    );
  },
);

test("a total is refused when it lacks its session, its cost or its models", (): void => {
  const line: string = rowLine(costTotalRow({ sessionId: undefined, totalCostUSD: undefined, modelUsage: undefined }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("cost-state", ["sessionId", "totalCostUSD", "modelUsage"]),
  );
});

test("a total is refused when a model lacks a cost or a token count, and the name of the model is guarded", (): void => {
  const line: string = rowLine(costTotalRow({ modelUsage: { "SECRET model": {} } }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("cost-state", [
      "modelUsage.<withheld>.inputTokens",
      "modelUsage.<withheld>.outputTokens",
      "modelUsage.<withheld>.cacheReadInputTokens",
      "modelUsage.<withheld>.cacheCreationInputTokens",
      "modelUsage.<withheld>.cacheCreationEphemeral5mInputTokens",
      "modelUsage.<withheld>.cacheCreationEphemeral1hInputTokens",
      "modelUsage.<withheld>.costUSD",
    ]),
  );
});

test("a total is refused when its session or any of its figures is malformed", (): void => {
  const line: string = rowLine(
    costTotalRow({
      sessionId: 7,
      startTime: -1,
      totalCostUSD: -1,
      hasUnknownModelCost: "no",
      modelUsage: {
        rye: modelUsage({
          inputTokens: -1,
          outputTokens: -1,
          cacheReadInputTokens: -1,
          cacheCreationInputTokens: -1,
          cacheCreationEphemeral5mInputTokens: -1,
          cacheCreationEphemeral1hInputTokens: -1,
          costUSD: -1,
          thinkingTokens: -1,
          webSearchRequests: 0.5,
        }),
      },
    }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("cost-state", [
      "sessionId",
      "startTime",
      "totalCostUSD",
      "hasUnknownModelCost",
      "modelUsage.rye.inputTokens",
      "modelUsage.rye.outputTokens",
      "modelUsage.rye.cacheReadInputTokens",
      "modelUsage.rye.cacheCreationInputTokens",
      "modelUsage.rye.cacheCreationEphemeral5mInputTokens",
      "modelUsage.rye.cacheCreationEphemeral1hInputTokens",
      "modelUsage.rye.costUSD",
      "modelUsage.rye.thinkingTokens",
      "modelUsage.rye.webSearchRequests",
    ]),
  );
});

test("a start that is no time that a date can hold is refused", (): void => {
  const lastTime = 8.64e15;
  const holds: string = rowLine(costTotalRow({ startTime: lastTime }));
  const doesNotHold: string = rowLine(costTotalRow({ startTime: lastTime + 1 }));

  const reading: RowReading = readRow(holds);

  expect(reading).toMatchObject({ fact: { countedSince: new Date(lastTime) } });
  expect((): RowReading => readRow(doesNotHold)).toThrow(new UnreadableRowError("cost-state", ["startTime"]));
});
