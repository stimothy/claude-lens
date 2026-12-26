import { expect, test } from "vitest";

import { aModel, someSettings } from "../../api/settings-overview.test-helper";
import { Formats } from "../../figures";
import {
  compactsNearTheEnd,
  daysOfDefaults,
  sentenceOnFile,
  sentencesOnSettings,
  undocumentedModels,
} from "./sentences";
import { AutoCompactOverview, AutoCompactSwitch, SettingsFileState } from "@claude-lens/contract";

const FORMATS = new Formats("en-US", "UTC");

test("a file that was read needs no word", (): void => {
  expect(sentenceOnFile({ file: "read", valuesNotUnderstood: 0 }, FORMATS)).toBeNull();
});

test.each<[SettingsFileState, number, string]>([
  ["read", 1, "1 variable for auto-compact in your settings has a value that is not understood"],
  ["read", 2, "2 variables for auto-compact in your settings have values that are not understood"],
  ["missing", 0, "There is no settings file"],
  ["unreadable", 0, "could not be read, so which windows apply is not known"],
  ["notJson", 0, "is not valid JSON, so Claude Code uses nothing of it"],
  ["otherShape", 0, "holds something other than settings, so Claude Code uses nothing of it"],
  ["doubtful", 0, "begins with a byte order mark"],
  ["doubtful", 1, "1 value for auto-compact in your settings file is not understood. Claude Code can refuse"],
  ["doubtful", 3, "3 values for auto-compact in your settings file are not understood. Claude Code can refuse"],
  [
    "doubtful",
    2,
    "for this, or for a byte order mark if the file begins with one, so which windows apply is not known",
  ],
])(
  "a file that is %s, with %d values not understood, is told in words",
  (file: SettingsFileState, valuesNotUnderstood: number, words: string): void => {
    expect(sentenceOnFile({ file, valuesNotUnderstood }, FORMATS)).toContain(words);
  },
);

test("settings that hold nothing beside the windows need no sentence", (): void => {
  expect(sentencesOnSettings(someSettings().autoCompact, FORMATS)).toEqual([]);
});

test("everything that the settings hold beside the windows is told while auto-compact is on", (): void => {
  const overview: AutoCompactOverview = anOverview({
    isExtendedContextOff: true,
    percentageOfWindow: 80,
    assumedContextWindowInTokens: 300_000,
    unknownModels: 1,
  });

  const sentences: string[] = sentencesOnSettings(overview, FORMATS);

  expect(sentences).toEqual([
    expect.stringMatching(/^CLAUDE_CODE_DISABLE_1M_CONTEXT turns the long context windows off\./),
    expect.stringMatching(/^CLAUDE_AUTOCOMPACT_PCT_OVERRIDE is 80%\. .*, but only for a model/),
    "CLAUDE_CODE_MAX_CONTEXT_TOKENS sets a context window of at most 300,000 tokens for models that Claude Code does not know.",
    "Your settings also set a window for 1 model that claude-lens does not know.",
  ]);
});

test.each<AutoCompactSwitch>(["autoCompactEnabled", "DISABLE_AUTO_COMPACT", "DISABLE_COMPACT"])(
  "while %s turns auto-compact off, no sentence says when Claude Code compacts",
  (name: AutoCompactSwitch): void => {
    const overview: AutoCompactOverview = anOverview({ turnedOffBy: [name], percentageOfWindow: 80 });

    expect(sentencesOnSettings(overview, FORMATS)).toEqual([`Auto-compact is turned off by ${name}.`]);
    expect(compactsNearTheEnd(anOverview({ turnedOffBy: [name] }))).toBe(false);
  },
);

test("Claude Code compacts near the end of a window, unless a percentage moves that moment", (): void => {
  expect(compactsNearTheEnd(anOverview({}))).toBe(true);
  expect(compactsNearTheEnd(anOverview({ percentageOfWindow: 80 }))).toBe(false);
});

test.each<[SettingsFileState, boolean]>([
  ["missing", true],
  ["notJson", true],
  ["otherShape", true],
  ["doubtful", false],
  ["unreadable", false],
])(
  "of a file that is %s, that Claude Code compacts near the end of a window is said: %s",
  (file: SettingsFileState, isSaid: boolean): void => {
    expect(compactsNearTheEnd(anOverview({ file }))).toBe(isSaid);
  },
);

test("the assumed context window counts for every model without compaction, but can be more than a row shows", (): void => {
  const overview: AutoCompactOverview = anOverview({
    turnedOffBy: ["autoCompactEnabled", "DISABLE_COMPACT"],
    isExtendedContextOff: true,
    assumedContextWindowInTokens: 300_000,
    models: [aModel({ contextWindowInTokens: 200_000, windowInTokens: null, source: "off" })],
  });

  const sentences: string[] = sentencesOnSettings(overview, FORMATS);

  expect(sentences).toEqual([
    "Auto-compact is turned off by autoCompactEnabled and DISABLE_COMPACT.",
    "CLAUDE_CODE_DISABLE_1M_CONTEXT turns the long context windows off. The table shows the ones that are left.",
    "CLAUDE_CODE_MAX_CONTEXT_TOKENS sets the context window of every model to at most 300,000 tokens while DISABLE_COMPACT is on.",
  ]);
});

test("a model that the documentation of Claude Code does not name is told, unless its context window is set", (): void => {
  const overview: AutoCompactOverview = anOverview({
    models: [aModel(), aModel({ name: "Example 2", source: "notKnown", windowInTokens: null, defaultWindow: null })],
  });

  const names: string[][] = [
    overview,
    { ...overview, assumedContextWindowInTokens: 300_000 },
    { ...overview, isExtendedContextOff: true },
    { ...overview, assumedContextWindowInTokens: 300_000, turnedOffBy: ["DISABLE_COMPACT" as const] },
  ].map(undocumentedModels);

  expect(names).toEqual([["Example 2"], ["Example 2"], [], []]);
});

test("the defaults were read between the first and the last of their days", (): void => {
  const models: AutoCompactOverview["models"] = ["2026-12-20", "2026-11-30", "2026-12-26"].map(
    (readOn: string): AutoCompactOverview["models"][number] => aModel({ defaultWindow: { tokens: 400_000, readOn } }),
  );

  expect(daysOfDefaults(models)).toEqual(["2026-11-30", "2026-12-26"]);
  expect(daysOfDefaults([aModel({ defaultWindow: null })])).toBeNull();
});

function anOverview(differences: Partial<AutoCompactOverview>): AutoCompactOverview {
  return someSettings({ autoCompact: differences }).autoCompact;
}
