import { expect, test } from "vitest";

import { CatalogModel, ModelCatalog } from "../../pricing";
import {
  LARGE_MODEL,
  madeUpCatalog,
  SMALL_MODEL,
  SUFFIX_MODEL,
  UNKNOWN_DEFAULT_MODEL,
} from "../made-up-catalog.test-helper";
import { AutoCompactFields, AutoCompactVariables, NOTHING_SET } from "./auto-compact-fields";
import { modelWindows } from "./model-windows";
import { AutoCompactWindowSource, ModelAutoCompact, PercentageApplies, WindowAdjustment } from "@claude-lens/contract";

const WITHOUT_EXTENDED_CONTEXT: Partial<AutoCompactVariables> = { isExtendedContextDisabled: true };

/** The window of a model in the order of the made-up catalog, in which the third one is that of the ID with the suffix. */
type ShortWindow = [windowInTokens: number | null, source: AutoCompactWindowSource];

interface Case {
  settings?: Partial<AutoCompactFields>;
  variables?: Partial<AutoCompactVariables>;
  windows: ShortWindow[];
}

interface PercentageCase {
  settings?: Partial<AutoCompactFields>;
  variables?: Partial<AutoCompactVariables>;
  applies: (PercentageApplies | null)[];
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
  const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), fieldsWith(settings, variables));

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
    const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), fieldsWith({}, variables));

    expect(models.map((model: ModelAutoCompact): number => model.contextWindowInTokens)).toEqual(contextWindows);
  },
);

// The rows of the table "When the percentage applies" in docs/design/0020-settings-of-claude-code.md.
test.each<[string, PercentageCase]>([
  [
    "applies to a model on its default only where Claude Code uses less than the model holds",
    { applies: ["notKnown", "yes", "no", "no", "notKnown"] },
  ],
  [
    "applies to a model that is set to auto as to one on its default",
    {
      settings: { window: 150_000, modelWindows: everyModelSetTo("auto") },
      applies: ["notKnown", "yes", "no", "no", "notKnown"],
    },
  ],
  [
    "applies to every model with a million tokens of its own without extended context",
    { variables: WITHOUT_EXTENDED_CONTEXT, applies: ["yes", "yes", "no", "notKnown"] },
  ],
  [
    "applies where the setting for all models is below the context window",
    { settings: { window: 199_999 }, applies: ["yes", "yes", "yes", "yes", "yes"] },
  ],
  [
    "applies where the setting for a model is below the context window",
    { settings: { modelWindows: everyModelSetTo(150_000) }, applies: ["yes", "yes", "yes", "yes", "yes"] },
  ],
  [
    "applies where the variable is below the context window",
    { variables: { window: 200 }, applies: ["yes", "yes", "yes", "yes", "yes"] },
  ],
  [
    "applies where a window below the context window is set without extended context",
    { settings: { window: 150_000 }, variables: WITHOUT_EXTENDED_CONTEXT, applies: ["yes", "yes", "yes", "yes"] },
  ],
  [
    "is not known to apply where the setting for all models is all the context that a model surely has",
    { settings: { window: 200_000 }, applies: ["yes", "yes", "yes", "notKnown", "notKnown"] },
  ],
  [
    "is not known to apply where the setting for a model is cut to the context window",
    {
      settings: { modelWindows: everyModelSetTo(5_000_000) },
      applies: ["notKnown", "yes", "notKnown", "notKnown", "notKnown"],
    },
  ],
  [
    "is not known to apply where the variable is cut to the context window",
    { variables: { window: 5_000_000 }, applies: ["notKnown", "yes", "notKnown", "notKnown", "notKnown"] },
  ],
  [
    "still applies to a model with a million tokens of its own where the setting is cut without extended context",
    {
      settings: { window: 500_000 },
      variables: WITHOUT_EXTENDED_CONTEXT,
      applies: ["yes", "yes", "notKnown", "notKnown"],
    },
  ],
  [
    "changes nothing about these models by the context window of other models",
    { variables: { contextWindow: 150_000 }, applies: ["notKnown", "yes", "no", "no", "notKnown"] },
  ],
  ["is not looked at when the setting turns auto-compact off", { settings: { isEnabled: false }, applies: noAnswer() }],
  [
    "is not looked at when the variable turns auto-compact off",
    { variables: { isAutoCompactDisabled: true }, applies: noAnswer() },
  ],
  [
    "is not looked at when every compaction is turned off",
    { variables: { isCompactDisabled: true, contextWindow: 150_000 }, applies: noAnswer() },
  ],
  ["is not looked at when none is set", { variables: { percentage: null }, applies: noAnswer() }],
])("the percentage %s", (_rule: string, { settings, variables, applies }: PercentageCase): void => {
  const fields: AutoCompactFields = fieldsWith(settings, { percentage: 50, ...variables });

  const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), fields);

  expect(models.map((model: ModelAutoCompact): PercentageApplies | null => model.percentageApplies)).toEqual(applies);
});

test("the percentage is not known to apply to a small model on its default when nobody knows that default", (): void => {
  const catalog: ModelCatalog = madeUpCatalog();
  const models: CatalogModel[] = catalog.models
    .filter(({ id }: CatalogModel): boolean => id === SMALL_MODEL)
    .map((model: CatalogModel): CatalogModel => ({ ...model, claudeCode: undefined }));

  const windows: ModelAutoCompact[] = modelWindows({ ...catalog, models }, fieldsWith({}, { percentage: 50 }));

  expect(windows).toMatchObject([{ id: SMALL_MODEL, source: "notKnown", percentageApplies: "notKnown" }]);
});

test.each<[string, Omit<Case, "windows">, (WindowAdjustment | null)[]]>([
  [
    "a setting for all models is cut where it is above the context window",
    { settings: { window: 300_000 } },
    [null, "cutToContextWindow", null, "cutToContextWindow", null],
  ],
  [
    "a setting for a model is cut where it is above the context window",
    { settings: { modelWindows: everyModelSetTo(5_000_000) } },
    Array<WindowAdjustment>(5).fill("cutToContextWindow"),
  ],
  [
    "a variable is cut where it is above the context window",
    { variables: { window: 200_001 } },
    [null, "cutToContextWindow", null, "cutToContextWindow", null],
  ],
  [
    "a setting is cut to what is left without extended context",
    { settings: { window: 300_000 }, variables: WITHOUT_EXTENDED_CONTEXT },
    Array<WindowAdjustment>(4).fill("cutToContextWindow"),
  ],
  ["a setting that is just the context window is not cut", { settings: { window: 200_000 } }, noAnswer()],
  [
    "a variable below 100,000 tokens is raised",
    { variables: { window: 99_999 } },
    Array<WindowAdjustment>(5).fill("raisedToSmallest"),
  ],
  ["a variable of 100,000 tokens stays", { variables: { window: 100_000 } }, noAnswer()],
  [
    "a default is not told as cut, also not without extended context",
    { variables: WITHOUT_EXTENDED_CONTEXT },
    Array<null>(4).fill(null),
  ],
  [
    "a setting is not told as cut while auto-compact is off",
    { settings: { isEnabled: false, window: 5_000_000 } },
    noAnswer(),
  ],
])("%s", (_rule: string, { settings, variables }: Omit<Case, "windows">, adjustments: unknown[]): void => {
  const models: ModelAutoCompact[] = modelWindows(madeUpCatalog(), fieldsWith(settings, variables));

  expect(models.map((model: ModelAutoCompact): WindowAdjustment | null => model.adjustment)).toEqual(adjustments);
});

function fieldsWith(
  settings: Partial<AutoCompactFields> = {},
  variables: Partial<AutoCompactVariables> = {},
): AutoCompactFields {
  return { ...NOTHING_SET, ...settings, variables: { ...NOTHING_SET.variables, ...variables } };
}

function everyModelSetTo(window: number | "auto"): AutoCompactFields["modelWindows"] {
  return new Map(
    [LARGE_MODEL, SUFFIX_MODEL, SMALL_MODEL, UNKNOWN_DEFAULT_MODEL].map((id: string): [string, number | "auto"] => [
      id,
      window,
    ]),
  );
}

function noAnswer(): null[] {
  return Array<null>(5).fill(null);
}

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
    adjustment: null,
    defaultWindow: { tokens: windowInTokens ?? 0, readOn: "2020-06-01" },
    percentageApplies: null,
  };
}
