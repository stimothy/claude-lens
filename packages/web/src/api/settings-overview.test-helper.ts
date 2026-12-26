import { AutoCompactOverview, HistorySize, ModelAutoCompact, SettingsOverview } from "@claude-lens/contract";

/** What a test says of made-up settings. It names only what it is about. */
export interface SettingsDifferences {
  /** What the settings of Claude Code say of auto-compact. */
  autoCompact?: Partial<AutoCompactOverview>;
  /** How large the history is. */
  history?: Partial<HistorySize>;
}

/** Made-up settings of a user who has set nothing of what the page shows, with one model and a small history. */
export function someSettings({ autoCompact = {}, history = {} }: SettingsDifferences = {}): SettingsOverview {
  return {
    autoCompact: {
      file: "read",
      valuesNotUnderstood: 0,
      unknownModels: 0,
      turnedOffBy: [],
      isExtendedContextOff: false,
      percentageOfWindow: null,
      assumedContextWindowInTokens: null,
      models: [aModel()],
      ...autoCompact,
    },
    history: { databaseInBytes: 48_200_000, logInBytes: 4_120_000, ...history },
  };
}

/** A made-up model that Claude Code compacts by its default. */
export function aModel(differences: Partial<ModelAutoCompact> = {}): ModelAutoCompact {
  return {
    id: "claude-example-1",
    name: "Example 1",
    hasSuffix: false,
    contextWindowInTokens: 1_000_000,
    windowInTokens: 400_000,
    source: "default",
    adjustment: null,
    defaultWindow: { tokens: 400_000, readOn: "2026-12-20" },
    percentageApplies: null,
    ...differences,
  };
}
