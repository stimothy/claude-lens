import { AutoCompactWindowSource, PercentageApplies, WindowAdjustment } from "@claude-lens/contract";

// The texts of the app are English, whatever the language of the browser is.
const ENGLISH_LIST = new Intl.ListFormat("en-US", { type: "conjunction" });

/** Every text of the page for the settings. This is the one place to change them. */
export const WORDING = {
  settings: "Settings",
  loading: "Loading the settings...",
  failure: "The settings could not be loaded. claude-lens has written the error to its output.",
  olderAnswer: "The history and the windows below are from an earlier answer.",

  look: "Look",
  keptInBrowser: "Kept in this browser",
  sample: "The colors that are shown now",
  running: "Running",
  warning: "Warning",
  error: "Error",
  link: "Link",
  chartLines: "Lines of the charts",

  history: "History",
  onlyShown: "Cannot be changed here",
  size: "Size",
  place: "Where",
  placeOfHistory: ".claude-lens in your home folder",

  windows: "Context and auto-compact",
  bySettings: "By your settings of Claude Code",
  model: "Model",
  contextWindow: "Context window (tokens)",
  autoCompactWindow: "Auto-compact window (tokens)",
  setBy: "Set by",
  withSuffix: (model: string): string => `${model} with [1m]`,
  off: "Off",
  notKnown: "Not known",
  sources: {
    default: "Default of Claude Code",
    modelSetting: "Your setting for this model",
    notKnown: "Not known",
    off: "Turned off by your settings",
    setting: "Your setting for all models",
    variable: "Variable in your settings",
  } satisfies Record<AutoCompactWindowSource, string>,
  adjustments: {
    cutToContextWindow: "Cut to the context window",
    raisedToSmallest: "Raised to the smallest window",
  } satisfies Record<WindowAdjustment, string>,
  defaultWindow: (tokens: string | null): string => `Default without settings: ${tokens ?? "not known"}`,
  percentageApplies: {
    no: "Percentage: does not apply",
    notKnown: "Percentage: not known if it applies",
    yes: "Percentage: applies",
  } satisfies Record<PercentageApplies, string>,

  missing:
    "There is no settings file in .claude in your home folder, so Claude Code uses its defaults. They are shown here.",
  unreadable:
    "Your settings file could not be read, so which windows apply is not known. Only the defaults are shown here.",
  notJson:
    "Your settings file is not valid JSON, so Claude Code uses nothing of it. The defaults that apply instead are shown here.",
  otherShape:
    "Your settings file holds something other than settings, so Claude Code uses nothing of it. The defaults that apply instead are shown here.",
  byteOrderMark:
    "Your settings file begins with a byte order mark, which some editors write. Whether Claude Code uses such a file is not known, so which windows apply is not known either. Only the defaults are shown here.",
  doubtful: (values: string, isOne: boolean): string =>
    `${values} ${isOne ? "value" : "values"} for auto-compact in your settings file ${isOne ? "is" : "are"} not understood. Claude Code can refuse the whole file for this, or for a byte order mark if the file begins with one, so which windows apply is not known. Only the defaults are shown here.`,
  valuesPassedOver: (values: string, isOne: boolean): string =>
    isOne
      ? "1 variable for auto-compact in your settings has a value that is not understood, so it is left out here."
      : `${values} variables for auto-compact in your settings have values that are not understood, so they are left out here.`,

  turnedOffBy: (switches: string[]): string => `Auto-compact is turned off by ${ENGLISH_LIST.format(switches)}.`,
  extendedContextOff:
    "CLAUDE_CODE_DISABLE_1M_CONTEXT turns the long context windows off. The table shows the ones that are left.",
  percentage: (percentage: string): string =>
    `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE is ${percentage}. Where this percentage applies, Claude Code compacts at ${percentage} of the auto-compact window. The table says for each model whether it does. With a percentage, the default window is the whole context window, wherever a default is known.`,
  assumedForEveryModel: (tokens: string): string =>
    `CLAUDE_CODE_MAX_CONTEXT_TOKENS sets the context window of every model to at most ${tokens} tokens while DISABLE_COMPACT is on.`,
  assumedForUnknownModels: (tokens: string): string =>
    `CLAUDE_CODE_MAX_CONTEXT_TOKENS sets a context window of at most ${tokens} tokens for models that Claude Code does not know.`,
  unknownModels: (models: string, isOne: boolean): string =>
    `Your settings also set a window for ${models} ${isOne ? "model" : "models"} that claude-lens does not know.`,

  suffix:
    "A model with [1m] is run under an ID that ends in [1m], which can let Claude Code use more of its context window.",
  looksOnlyThere:
    "claude-lens looks only at settings.json in .claude in your home folder. The settings of a project or an administrator, a flag, a variable of the terminal, another folder in CLAUDE_CONFIG_DIR or a mistake elsewhere in the file can lead to other windows.",
  beforeFull: "Claude Code compacts a little before a window is full.",
  undocumented: (models: string[]): string =>
    `The documentation of Claude Code does not name ${ENGLISH_LIST.format(models)}, so the context window there can be smaller than shown.`,
  defaultsReadOn: (days: string): string =>
    `The defaults were read in the documentation of Claude Code on ${days} and can have changed since.`,
} as const;
