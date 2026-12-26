import { CatalogModel, ClaudeCodeFigures, ModelCatalog } from "../../pricing";
import { AutoCompactFields, SMALLEST_WINDOW_IN_TOKENS } from "./auto-compact-fields";
import { AutoCompactSwitch, DefaultAutoCompactWindow, ModelAutoCompact } from "@claude-lens/contract";

const CONTEXT_WINDOW_WITHOUT_EXTENDED_CONTEXT_IN_TOKENS = 200_000;

/** The window that applies, and where it comes from. */
type AppliedWindow = Pick<ModelAutoCompact, "source" | "windowInTokens">;

/** A model as Claude Code runs it, before the settings are looked at. */
type RunningModel = Omit<ModelAutoCompact, keyof AppliedWindow>;

/** What the settings turn auto-compact off with, which is nothing while it is on. */
export function switchesThatTurnOff({ isEnabled, variables }: AutoCompactFields): AutoCompactSwitch[] {
  const switches: [AutoCompactSwitch, boolean][] = [
    ["autoCompactEnabled", isEnabled === false],
    ["DISABLE_AUTO_COMPACT", variables.isAutoCompactDisabled === true],
    ["DISABLE_COMPACT", variables.isCompactDisabled === true],
  ];

  return switches
    .filter(([, turnsOff]: [AutoCompactSwitch, boolean]): boolean => turnsOff)
    .map(([name]: [AutoCompactSwitch, boolean]): AutoCompactSwitch => name);
}

/**
 * Works out the auto-compact window of each model of the catalog by what the settings file holds, in the order in which
 * Claude Code looks at them: the variable, the entry of the model, the setting for all models and its own default. A model
 * that has more context under the ID with the suffix `[1m]` comes twice, unless the settings turn that off.
 */
export function modelWindows(catalog: ModelCatalog, fields: AutoCompactFields): ModelAutoCompact[] {
  return catalog.models
    .flatMap((model: CatalogModel): RunningModel[] => waysToRun(model, fields))
    .map((model: RunningModel): ModelAutoCompact => ({ ...model, ...appliedWindow(model, fields) }));
}

/** The same list for a file of which nobody can say what it sets. Only the default of each model can be told then. */
export function modelWindowsWithoutSettings(models: ModelAutoCompact[]): ModelAutoCompact[] {
  return models.map((model: ModelAutoCompact): ModelAutoCompact => ({
    ...model,
    windowInTokens: null,
    source: "notKnown",
  }));
}

function waysToRun(model: CatalogModel, { variables }: AutoCompactFields): RunningModel[] {
  const { id, name, contextWindowInTokens, claudeCode }: CatalogModel = model;
  const largest: number = variables.isExtendedContextDisabled
    ? CONTEXT_WINDOW_WITHOUT_EXTENDED_CONTEXT_IN_TOKENS
    : Infinity;
  // Only when nothing is compacted, this variable also holds for the models that Claude Code knows.
  const assumed: number | null = variables.isCompactDisabled ? variables.contextWindow : null;
  const withoutSuffix: RunningModel = {
    id,
    name,
    hasSuffix: false,
    contextWindowInTokens: Math.min(
      assumed ?? claudeCode?.contextWindowWithoutSuffixInTokens ?? contextWindowInTokens,
      largest,
    ),
    defaultWindow: claudeCode ? defaultOf(claudeCode, claudeCode.defaultAutoCompactWindowInTokens) : null,
  };
  if (claudeCode?.contextWindowWithoutSuffixInTokens === undefined || variables.isExtendedContextDisabled) {
    return [withoutSuffix];
  }

  // With the suffix, Claude Code has no smaller default for such a model: it compacts where the context window ends.
  return [
    withoutSuffix,
    {
      ...withoutSuffix,
      hasSuffix: true,
      contextWindowInTokens: assumed ?? contextWindowInTokens,
      defaultWindow: defaultOf(claudeCode, contextWindowInTokens),
    },
  ];
}

function defaultOf({ readOn }: ClaudeCodeFigures, tokens: number): DefaultAutoCompactWindow {
  return { tokens, readOn: readOn.toISOString().slice(0, "2026-12-26".length) };
}

function appliedWindow(model: RunningModel, fields: AutoCompactFields): AppliedWindow {
  if (switchesThatTurnOff(fields).length > 0) {
    return { windowInTokens: null, source: "off" };
  }
  const largest: number = model.contextWindowInTokens;
  const { variables, window }: AutoCompactFields = fields;
  if (variables.window !== null) {
    const accepted: number = Math.max(variables.window, SMALLEST_WINDOW_IN_TOKENS);

    return { windowInTokens: Math.min(accepted, largest), source: "variable" };
  }
  const modelWindow: number | "auto" | undefined = fields.modelWindows.get(model.id);
  if (typeof modelWindow === "number") {
    return { windowInTokens: Math.min(modelWindow, largest), source: "modelSetting" };
  }
  if (modelWindow === undefined && window !== null) {
    return { windowInTokens: Math.min(window, largest), source: "setting" };
  }
  if (model.defaultWindow === null) {
    return { windowInTokens: null, source: "notKnown" };
  }

  return {
    // With a percentage, the default is the whole context window.
    windowInTokens: variables.percentage === null ? Math.min(model.defaultWindow.tokens, largest) : largest,
    source: modelWindow === "auto" ? "modelSetting" : "default",
  };
}
