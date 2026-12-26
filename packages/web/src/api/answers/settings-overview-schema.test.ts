import { expect, test } from "vitest";

import { aModel, someSettings } from "../settings-overview.test-helper";
import { pathsIn, withValueAt } from "./broken-answers.test-helper";
import { SETTINGS_OVERVIEW } from "./settings-overview-schema";
import {
  AutoCompactSwitch,
  AutoCompactWindowSource,
  PercentageApplies,
  SettingsFileState,
  SettingsOverview,
  WindowAdjustment,
} from "@claude-lens/contract";

const SETTINGS: SettingsOverview = someSettings({
  autoCompact: {
    turnedOffBy: ["DISABLE_COMPACT"],
    percentageOfWindow: 80,
    assumedContextWindowInTokens: 300_000,
    models: [aModel({ adjustment: "cutToContextWindow", percentageApplies: "yes" })],
  },
});

test("the settings pass as they are", (): void => {
  const checked: SettingsOverview = SETTINGS_OVERVIEW.parse(SETTINGS);

  expect(checked).toEqual(SETTINGS);
});

test("the settings pass with everything that can be unknown", (): void => {
  const settings: SettingsOverview = someSettings({
    autoCompact: { models: [aModel({ windowInTokens: null, source: "notKnown", defaultWindow: null })] },
    history: { databaseInBytes: null, logInBytes: null },
  });

  const checked: SettingsOverview = SETTINGS_OVERVIEW.parse(settings);

  expect(checked).toEqual(settings);
});

test.each<SettingsFileState>(["doubtful", "missing", "notJson", "otherShape", "read", "unreadable"])(
  "a settings file that is %s passes",
  (file: SettingsFileState): void => {
    expect(SETTINGS_OVERVIEW.parse(someSettings({ autoCompact: { file } })).autoCompact.file).toBe(file);
  },
);

test.each<AutoCompactWindowSource>(["default", "modelSetting", "notKnown", "off", "setting", "variable"])(
  "a window from the source %s passes",
  (source: AutoCompactWindowSource): void => {
    const settings: SettingsOverview = someSettings({ autoCompact: { models: [aModel({ source })] } });

    expect(SETTINGS_OVERVIEW.parse(settings)).toEqual(settings);
  },
);

test.each<PercentageApplies>(["no", "notKnown", "yes"])(
  "a percentage of which the answer to whether it applies is %s passes",
  (percentageApplies: PercentageApplies): void => {
    const settings: SettingsOverview = someSettings({ autoCompact: { models: [aModel({ percentageApplies })] } });

    expect(SETTINGS_OVERVIEW.parse(settings)).toEqual(settings);
  },
);

test.each<WindowAdjustment>(["cutToContextWindow", "raisedToSmallest"])(
  "a window with the adjustment %s passes",
  (adjustment: WindowAdjustment): void => {
    const settings: SettingsOverview = someSettings({ autoCompact: { models: [aModel({ adjustment })] } });

    expect(SETTINGS_OVERVIEW.parse(settings)).toEqual(settings);
  },
);

test("each of the switches that turn auto-compact off passes", (): void => {
  const turnedOffBy: AutoCompactSwitch[] = ["autoCompactEnabled", "DISABLE_AUTO_COMPACT", "DISABLE_COMPACT"];

  const checked: SettingsOverview = SETTINGS_OVERVIEW.parse(someSettings({ autoCompact: { turnedOffBy } }));

  expect(checked.autoCompact.turnedOffBy).toEqual(turnedOffBy);
});

test.each(pathsIn(SETTINGS))("settings without the right value at %s are refused", (path: string): void => {
  const missing: unknown = withValueAt(SETTINGS, path, undefined);
  const wrong: unknown = withValueAt(SETTINGS, path, ["made up"]);

  expect(SETTINGS_OVERVIEW.safeParse(missing).success).toBe(false);
  expect(SETTINGS_OVERVIEW.safeParse(wrong).success).toBe(false);
});

test.each(["yesterday", "2026-12-20T10:00:00Z", "2026-13-40"])(
  "a default that was read on %j is refused",
  (day: string): void => {
    const settings: unknown = withValueAt(SETTINGS, "autoCompact.models.0.defaultWindow.readOn", day);

    expect(SETTINGS_OVERVIEW.safeParse(settings).success).toBe(false);
  },
);
