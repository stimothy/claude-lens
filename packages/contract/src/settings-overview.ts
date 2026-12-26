/**
 * What became of reading the settings file that Claude Code keeps for the user.
 *
 * - `doubtful`: it was read, but nobody knows whether Claude Code uses it. Either a setting that the server looks for has a
 *   value of another type or form than Claude Code documents, for which it can refuse the whole file, or the file begins with
 *   a byte order mark. So nothing that the file sets is told.
 * - `missing`: there is none, so Claude Code uses its defaults.
 * - `notJson`: it is no JSON. Claude Code then uses nothing of it.
 * - `otherShape`: it is JSON, but no object with settings. Claude Code then uses nothing of it either.
 * - `read`: it was read. A variable in it can still have a text that is not understood, which is passed over. This does not
 *   say that the file is in effect: the server looks only at the settings and variables that it takes, so it notices no
 *   mistake in another one, for which Claude Code can still refuse the whole file.
 * - `unreadable`: it is there and could not be read, so nobody knows what it sets.
 */
export type SettingsFileState = "doubtful" | "missing" | "notJson" | "otherShape" | "read" | "unreadable";

/** What in the settings file turns auto-compact off: the setting itself, or a variable for the environment. */
export type AutoCompactSwitch = "autoCompactEnabled" | "DISABLE_AUTO_COMPACT" | "DISABLE_COMPACT";

/**
 * Where the auto-compact window of a model comes from.
 *
 * - `default`: nothing is set, so it is the one that Claude Code uses by itself.
 * - `modelSetting`: the entry of the model in `modelSettings`. It can also ask for the default.
 * - `notKnown`: nobody can say, because the file is `doubtful` or `unreadable`, or because the default applies and is not
 *   known.
 * - `off`: there is none, because auto-compact is turned off.
 * - `setting`: `autoCompactWindow`, which is meant for all models.
 * - `variable`: `CLAUDE_CODE_AUTO_COMPACT_WINDOW`, which is meant for all models too and comes before every setting.
 */
export type AutoCompactWindowSource = "default" | "modelSetting" | "notKnown" | "off" | "setting" | "variable";

/**
 * How Claude Code changes a window that is set before it uses it.
 *
 * - `cutToContextWindow`: more was set than the context window of the model, so the context window is used.
 * - `raisedToSmallest`: less was set than the smallest window that Claude Code takes, so that one is used.
 */
export type WindowAdjustment = "cutToContextWindow" | "raisedToSmallest";

/** Whether `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` applies to a model. `notKnown` means that nobody can say. */
export type PercentageApplies = "no" | "notKnown" | "yes";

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
  /**
   * How much context the model has in Claude Code by these settings, which no auto-compact window exceeds. When
   * `defaultWindow` is `null`, it is the model's own context window and not known to be what Claude Code uses, so a window
   * above 200,000 tokens is not certain then.
   */
  contextWindowInTokens: number;
  /** The auto-compact window that applies, or `null` when the source is `notKnown` or `off`. */
  windowInTokens: number | null;
  /** Where that window comes from. */
  source: AutoCompactWindowSource;
  /** How that window differs from the one that is set, or `null` when it is the same or when none is set. */
  adjustment: WindowAdjustment | null;
  /** What holds when the file sets nothing at all, or `null` when that is not known. */
  defaultWindow: DefaultAutoCompactWindow | null;
  /**
   * Whether the percentage of the settings applies to this model, or `null` when none is set and while auto-compact is
   * turned off. It applies only where Claude Code compacts before the context limit of the model.
   */
  percentageApplies: PercentageApplies | null;
}

/**
 * What the user's own settings file of Claude Code says of auto-compact, and what follows from it. It is not all that
 * counts: a project, an administrator, a flag or the environment of a terminal can say something else, and the server
 * looks at none of these.
 */
export interface AutoCompactOverview {
  /**
   * What became of reading the file. Unless it is `read`, the fields below hold nothing of the file, except that
   * `valuesNotUnderstood` also counts for one that is `doubtful`.
   */
  file: SettingsFileState;
  /**
   * How many of the settings and variables that the server looks for have a value that it does not understand. In a file
   * that is `read`, these are texts of variables. The windows are then those without these variables.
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
   *
   * It does not apply to every model: `percentageApplies` of each says whether it does. So no moment can be worked out from the
   * percentage and a window alone.
   */
  percentageOfWindow: number | null;
  /**
   * The context window by `CLAUDE_CODE_MAX_CONTEXT_TOKENS`, or `null` when that is not set. It is meant for models that
   * Claude Code does not know. For the models here it counts only while `DISABLE_COMPACT` is among `turnedOffBy`, and is then
   * already in their `contextWindowInTokens`.
   */
  assumedContextWindowInTokens: number | null;
  /** The models that the server knows, the ones of one family together and the newest of it first. */
  models: ModelAutoCompact[];
}

/** How large the files of the history are. A size that could not be read is `null`. */
export interface HistorySize {
  /** The file that holds what is saved, as large as it is on the disk. */
  databaseInBytes: number | null;
  /**
   * SQLite's write-ahead log beside it, which can hold what was saved last. It is 0 when there is no such file. It is a part
   * of the history and no log that a user may delete, so a page adds it to the size of the database and does not name it.
   */
  logInBytes: number | null;
}

/** What the page for the settings shows and does not set. It holds no path and no text of a file. */
export interface SettingsOverview {
  /** What the settings of Claude Code say of auto-compact. */
  autoCompact: AutoCompactOverview;
  /** How large the history is. */
  history: HistorySize;
}
