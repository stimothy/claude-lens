import { CatalogModel, ClaudeCodeFigures, ModelCatalog } from "../../pricing";
import { AutoCompactFields, SMALLEST_WINDOW_IN_TOKENS } from "./auto-compact-fields";
import {
  AutoCompactSwitch,
  DefaultAutoCompactWindow,
  ModelAutoCompact,
  PercentageApplies,
  WindowAdjustment,
} from "@claude-lens/contract";

const CONTEXT_WINDOW_WITHOUT_EXTENDED_CONTEXT_IN_TOKENS = 200_000;

/** The window that applies, where it comes from, and what became of the one that is set. */
type AppliedWindow = Pick<ModelAutoCompact, "adjustment" | "source" | "windowInTokens">;

/** A model as Claude Code runs it, before the settings for its window are looked at. */
type RunningModel = Omit<ModelAutoCompact, "percentageApplies" | keyof AppliedWindow>;

/** A window that the settings name, before Claude Code changes it to one that it can use. */
interface SetWindow {
  tokens: number;
  source: "modelSetting" | "setting" | "variable";
}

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
  return catalog.models.flatMap((model: CatalogModel): ModelAutoCompact[] =>
    waysToRun(model, fields).map((running: RunningModel): ModelAutoCompact => ({
      ...running,
      ...appliedWindow(running, fields),
      percentageApplies: whetherPercentageApplies(model, running, fields),
    })),
  );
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
    return { windowInTokens: null, source: "off", adjustment: null };
  }
  const largest: number = model.contextWindowInTokens;
  const set: SetWindow | null = windowThatIsSet(model.id, fields);
  if (set !== null) {
    const windowInTokens: number = Math.min(Math.max(set.tokens, SMALLEST_WINDOW_IN_TOKENS), largest);

    return { windowInTokens, source: set.source, adjustment: adjustmentOf(set.tokens, windowInTokens) };
  }
  if (model.defaultWindow === null) {
    return { windowInTokens: null, source: "notKnown", adjustment: null };
  }

  return {
    // With a percentage, the default is the whole context window.
    windowInTokens: fields.variables.percentage === null ? Math.min(model.defaultWindow.tokens, largest) : largest,
    source: fields.modelWindows.has(model.id) ? "modelSetting" : "default",
    adjustment: null,
  };
}

/** Finds the first window that is set, or gives `null` for a model on its default, also when its entry asks for that. */
function windowThatIsSet(id: string, { variables, modelWindows, window }: AutoCompactFields): SetWindow | null {
  if (variables.window !== null) {
    return { tokens: variables.window, source: "variable" };
  }
  const modelWindow: number | "auto" | undefined = modelWindows.get(id);
  if (typeof modelWindow === "number") {
    return { tokens: modelWindow, source: "modelSetting" };
  }

  return modelWindow === undefined && window !== null ? { tokens: window, source: "setting" } : null;
}

function adjustmentOf(setInTokens: number, windowInTokens: number): WindowAdjustment | null {
  if (windowInTokens === setInTokens) {
    return null;
  }

  return windowInTokens < setInTokens ? "cutToContextWindow" : "raisedToSmallest";
}

/**
 * Tells whether a percentage applies, by the table in docs/design/0020-settings-of-claude-code.md and nothing else. What the
 * table leaves open is not known.
 */
function whetherPercentageApplies(
  { claudeCode, contextWindowInTokens: ownContextWindow }: CatalogModel,
  { id, hasSuffix, contextWindowInTokens }: RunningModel,
  fields: AutoCompactFields,
): PercentageApplies | null {
  if (fields.variables.percentage === null || switchesThatTurnOff(fields).length > 0) {
    return null;
  }
  // Claude Code compacts such a model before the limit of the model itself, whatever window is set.
  if (claudeCode !== undefined && contextWindowInTokens < ownContextWindow) {
    return "yes";
  }
  const set: SetWindow | null = windowThatIsSet(id, fields);
  if (set !== null) {
    // Of a model without figures of Claude Code, nobody knows whether Claude Code uses more than this.
    const surelyUsed: number =
      claudeCode === undefined
        ? Math.min(contextWindowInTokens, CONTEXT_WINDOW_WITHOUT_EXTENDED_CONTEXT_IN_TOKENS)
        : contextWindowInTokens;

    return set.tokens < surelyUsed ? "yes" : "notKnown";
  }
  const isLongByItself: boolean = ownContextWindow > CONTEXT_WINDOW_WITHOUT_EXTENDED_CONTEXT_IN_TOKENS && !hasSuffix;

  return claudeCode === undefined || isLongByItself ? "notKnown" : "no";
}
