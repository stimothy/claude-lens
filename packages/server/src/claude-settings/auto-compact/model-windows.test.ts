import { expect, test } from "vitest";

import {
  LARGE_MODEL,
  madeUpCatalog,
  SMALL_MODEL,
  SUFFIX_MODEL,
  UNKNOWN_DEFAULT_MODEL,
} from "../made-up-catalog.test-helper";
import { AutoCompactFields, AutoCompactVariables, NOTHING_SET } from "./auto-compact-fields";
import { modelWindows } from "./model-windows";
import { AutoCompactWindowSource, ModelAutoCompact } from "@claude-lens/contract";

/** The window of a model in the order of the made-up catalog, in which the third one is that of the ID with the suffix. */
type ShortWindow = [windowInTokens: number | null, source: AutoCompactWindowSource];

interface Case {
  settings?: Partial<AutoCompactFields>;
  variables?: Partial<AutoCompactVariables>;
  windows: ShortWindow[];
}

test("without a setting, each model has the default of Claude Code, with the day it was read", (): void => {
  const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), NOTHING_SET);

  expect(models).toEqual([
    aModel(LARGE_MODEL, { windowInTokens: 400_000, contextWindowInTokens: 1_000_000 }),
    aModel(SUFFIX_MODEL, { windowInTokens: 200_000, contextWindowInTokens: 200_000 }),
    aModel(SUFFIX_MODEL, { windowInTokens: 1_000_000, contextWindowInTokens: 1_000_000, hasSuffix: true }),
    aModel(SMALL_MODEL, { windowInTokens: 200_000, contextWindowInTokens: 200_000 }),
    {
      ...aModel(UNKNOWN_DEFAULT_MODEL, { windowInTokens: null, contextWindowInTokens: 1_000_000 }),
      source: "notKnown",
      defaultWindow: null,
    },
  ]);
});

test.each<[string, Case]>([
  [
    "the setting for all models comes before the default, and ends at the context window",
    {
      settings: { window: 500_000 },
      windows: [
        [500_000, "setting"],
        [200_000, "setting"],
        [500_000, "setting"],
        [200_000, "setting"],
        [500_000, "setting"],
      ],
    },
  ],
  [
    "the setting for a model comes before the one for all, and ends at the context window",
    {
      settings: {
        window: 150_000,
        modelWindows: new Map([
          [LARGE_MODEL, 2_000_000],
          [SUFFIX_MODEL, 500_000],
        ]),
      },
      windows: [
        [1_000_000, "modelSetting"],
        [200_000, "modelSetting"],
        [500_000, "modelSetting"],
        [150_000, "setting"],
        [150_000, "setting"],
      ],
    },
  ],
  [
    "a model that is set to auto gets the default in spite of the setting for all",
    {
      settings: {
        window: 150_000,
        modelWindows: new Map([
          [LARGE_MODEL, "auto"],
          [UNKNOWN_DEFAULT_MODEL, "auto"],
        ]),
      },
      windows: [
        [400_000, "modelSetting"],
        [150_000, "setting"],
        [150_000, "setting"],
        [150_000, "setting"],
        [null, "notKnown"],
      ],
    },
  ],
  [
    "the variable comes before every setting, and ends at the context window",
    {
      settings: { window: 150_000, modelWindows: new Map([[LARGE_MODEL, 300_000]]) },
      variables: { window: 600_000 },
      windows: [
        [600_000, "variable"],
        [200_000, "variable"],
        [600_000, "variable"],
        [200_000, "variable"],
        [600_000, "variable"],
      ],
    },
  ],
  [
    "a variable below 100,000 tokens counts as 100,000",
    { variables: { window: 200 }, windows: Array<ShortWindow>(5).fill([100_000, "variable"]) },
  ],
  [
    "a percentage makes the whole context window the default",
    {
      settings: { modelWindows: new Map([[SMALL_MODEL, 150_000]]) },
      variables: { percentage: 50 },
      windows: [
        [1_000_000, "default"],
        [200_000, "default"],
        [1_000_000, "default"],
        [150_000, "modelSetting"],
        [null, "notKnown"],
      ],
    },
  ],
  [
    "without extended context, no window is larger than 200,000 tokens, and no model runs with the suffix",
    {
      settings: { modelWindows: new Map([[LARGE_MODEL, 500_000]]) },
      variables: { isExtendedContextDisabled: true },
      windows: [
        [200_000, "modelSetting"],
        [200_000, "default"],
        [200_000, "default"],
        [null, "notKnown"],
      ],
    },
  ],
  [
    "a percentage makes the whole context window the default of a model that is set to auto too",
    {
      settings: { modelWindows: new Map([[LARGE_MODEL, "auto"]]) },
      variables: { percentage: 50 },
      windows: [
        [1_000_000, "modelSetting"],
        [200_000, "default"],
        [1_000_000, "default"],
        [200_000, "default"],
        [null, "notKnown"],
      ],
    },
  ],
  [
    "a percentage makes no window larger than 200,000 tokens without extended context",
    {
      variables: { percentage: 50, isExtendedContextDisabled: true },
      windows: [
        [200_000, "default"],
        [200_000, "default"],
        [200_000, "default"],
        [null, "notKnown"],
      ],
    },
  ],
  [
    "the context window of other models changes nothing about these",
    {
      variables: { contextWindow: 150_000 },
      windows: [
        [400_000, "default"],
        [200_000, "default"],
        [1_000_000, "default"],
        [200_000, "default"],
        [null, "notKnown"],
      ],
    },
  ],
  ["the setting turns auto-compact off", { settings: { isEnabled: false, window: 150_000 }, windows: allOff() }],
  [
    "a variable turns auto-compact off, and the setting does not turn it on again",
    { settings: { isEnabled: true }, variables: { isAutoCompactDisabled: true }, windows: allOff() },
  ],
  [
    "the variable that turns every compaction off turns auto-compact off too",
    { variables: { isCompactDisabled: true, window: 150_000 }, windows: allOff() },
  ],
])("%s", (_rule: string, { settings, variables, windows }: Case): void => {
  const fields: AutoCompactFields = {
    ...NOTHING_SET,
    ...settings,
    variables: { ...NOTHING_SET.variables, ...variables },
  };

  const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), fields);

  expect(models.map((model: ModelAutoCompact): ShortWindow => [model.windowInTokens, model.source])).toEqual(windows);
});

test.each<[string, Partial<AutoCompactVariables>, number[]]>([
  ["is the smaller one without extended context", { isExtendedContextDisabled: true }, Array<number>(4).fill(200_000)],
  [
    "is the one that a variable names when every compaction is off",
    { isCompactDisabled: true, contextWindow: 1_500_000 },
    Array<number>(5).fill(1_500_000),
  ],
  [
    "is at most the smaller one without extended context, also when a variable names a larger one",
    { isCompactDisabled: true, contextWindow: 1_500_000, isExtendedContextDisabled: true },
    Array<number>(4).fill(200_000),
  ],
  [
    "is its own when only auto-compact is off",
    { isAutoCompactDisabled: true, isCompactDisabled: false, contextWindow: 300_000 },
    [1_000_000, 200_000, 1_000_000, 200_000, 1_000_000],
  ],
])(
  "the context window of each model %s",
  (_rule: string, variables: Partial<AutoCompactVariables>, contextWindows: number[]): void => {
    const fields: AutoCompactFields = { ...NOTHING_SET, variables: { ...NOTHING_SET.variables, ...variables } };

    const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), fields);

    expect(models.map((model: ModelAutoCompact): number => model.contextWindowInTokens)).toEqual(contextWindows);
  },
);

function allOff(): ShortWindow[] {
  return Array<ShortWindow>(5).fill([null, "off"]);
}

function aModel(
  id: string,
  {
    windowInTokens,
    contextWindowInTokens,
    hasSuffix = false,
  }: Partial<ModelAutoCompact> & Pick<ModelAutoCompact, "contextWindowInTokens" | "windowInTokens">,
): ModelAutoCompact {
  return {
    id,
    name: `The model ${id}`,
    hasSuffix,
    contextWindowInTokens,
    windowInTokens,
    source: "default",
    defaultWindow: { tokens: windowInTokens ?? 0, readOn: "2020-06-01" },
  };
}
