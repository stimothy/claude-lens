/**
 * What became of reading the settings file that Claude Code keeps for the user.
 *
 * - `missing`: there is none, so Claude Code uses its defaults.
 * - `notJson`: it is no JSON. Claude Code then uses nothing of it.
 * - `otherShape`: it is JSON, but no object with settings. Claude Code then uses nothing of it either.
 * - `read`: it was read. A value in it can still be of a form that the server does not understand.
 * - `unreadable`: it is there and could not be read, so nobody knows what it sets.
 */
export type SettingsFileState = "missing" | "notJson" | "otherShape" | "read" | "unreadable";

/** What in the settings file turns auto-compact off: the setting itself, or a variable for the environment. */
export type AutoCompactSwitch = "autoCompactEnabled" | "DISABLE_AUTO_COMPACT" | "DISABLE_COMPACT";

/**
 * Where the auto-compact window of a model comes from.
 *
 * - `default`: nothing is set, so it is the one that Claude Code uses by itself.
 * - `modelSetting`: the entry of the model in `modelSettings`. It can also ask for the default.
 * - `notKnown`: nobody can say, because the file could not be read, or nothing is set and the default is not known.
 * - `off`: there is none, because auto-compact is turned off.
 * - `setting`: `autoCompactWindow`, which is meant for all models.
 * - `variable`: `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, which is meant for all models too and comes before every setting.
 */
export type AutoCompactWindowSource = "default" | "modelSetting" | "notKnown" | "off" | "setting" | "variable";

/** The auto-compact window that Claude Code used by itself for a model on one day. */
export interface DefaultAutoCompactWindow {
  /** How full the context gets before it is compacted. */
  tokens: number;
  /** The day it was read in the documentation, such as `2026-12-26`. It can have changed since. */
  readOn: string;
}

/** How a model is compacted by what the settings file holds. */
export interface ModelAutoCompact {
  /** The ID of the model. Two entries share it when Claude Code can run the model in two ways. */
  id: string;
  /** What people call the model. */
  name: string;
  /** Whether this is about the model as Claude Code runs it under the ID with `[1m]` at its end. */
  hasSuffix: boolean;
  /** How much of its context window Claude Code uses, which no auto-compact window exceeds. */
  contextWindowInTokens: number;
  /** How full the context gets before it is compacted, or `null` when the source is `notKnown` or `off`. */
  windowInTokens: number | null;
  /** Where that window comes from. */
  source: AutoCompactWindowSource;
  /** What holds when the file sets nothing at all, or `null` when that is not known. */
  defaultWindow: DefaultAutoCompactWindow | null;
}

/**
 * What the user's own settings file of Claude Code says of auto-compact, and what follows from it. It is not all that
 * counts: a project, an administrator, a flag or the environment of a terminal can say something else, and the server
 * looks at none of these.
 */
export interface AutoCompactOverview {
  /** What became of reading the file. Unless it is `read`, nothing of the file is in the fields below. */
  file: SettingsFileState;
  /**
   * How many of the settings that the server looks for have a value of a form that it does not understand. It leaves them
   * out. Claude Code can go further and use nothing of a file with such a value.
   */
  valuesNotUnderstood: number;
  /** For how many models that the server does not know the file sets a window. */
  unknownModels: number;
  /** What turns auto-compact off. It is empty while auto-compact is on. */
  turnedOffBy: AutoCompactSwitch[];
  /** Whether `CLAUDE_CODE_DISABLE_1M_CONTEXT` keeps every model to a context window of 200,000 tokens. */
  isExtendedContextOff: boolean;
  /**
   * At which percentage of the window Claude Code is to compact by `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE`, from 1 to 100, or
   * `null` when that is not set. It moves the moment within the window and not the window that each model shows.
   */
  percentageOfWindow: number | null;
  /**
   * The context window by `CLAUDE_CODE_MAX_CONTEXT_TOKENS`, or `null` when that is not set. It is meant for models that
   * Claude Code does not know, so it changes nothing about the models here.
   */
  assumedContextWindowInTokens: number | null;
  /** The models that the server knows, the ones of one family together and the newest of it first. */
  models: ModelAutoCompact[];
}

/** How large the files of the history are. A size that could not be read is `null`. */
export interface HistorySize {
  /** The file that holds what is saved, as large as it is on the disk. */
  databaseInBytes: number | null;
  /** The log beside it, in which SQLite keeps what was saved last. It is 0 when there is no such file. */
  logInBytes: number | null;
}

/** What the page for the settings shows and does not set. It holds no path and no text of a file. */
export interface SettingsOverview {
  /** What the settings of Claude Code say of auto-compact. */
  autoCompact: AutoCompactOverview;
  /** How large the history is. */
  history: HistorySize;
}
