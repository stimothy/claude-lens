import { Formats } from "../../figures";
import { WORDING } from "../wording";
import { AutoCompactOverview, ModelAutoCompact } from "@claude-lens/contract";

/** Says what became of reading the settings file, or gives `null` when it was read and there is nothing to add. */
export function sentenceOnFile(
  { file, valuesNotUnderstood }: Pick<AutoCompactOverview, "file" | "valuesNotUnderstood">,
  formats: Pick<Formats, "count">,
): string | null {
  const values: [string, boolean] = [formats.count(valuesNotUnderstood), valuesNotUnderstood === 1];

  switch (file) {
    case "read":
      return valuesNotUnderstood > 0 ? WORDING.valuesPassedOver(...values) : null;
    case "doubtful":
      // A file is in doubt for a value or for its byte order mark, so without such a value it is the mark.
      return valuesNotUnderstood > 0 ? WORDING.doubtful(...values) : WORDING.byteOrderMark;
    case "missing":
    case "notJson":
    case "otherShape":
    case "unreadable":
      return WORDING[file];
  }
}

/**
 * Says what the settings hold beside the window of each model. It is empty for most users. The settings are told together, so
 * none of these sentences may say what another setting undoes.
 */
export function sentencesOnSettings(
  overview: AutoCompactOverview,
  formats: Pick<Formats, "count" | "percentage">,
): string[] {
  const { turnedOffBy, isExtendedContextOff, percentageOfWindow, unknownModels }: AutoCompactOverview = overview;
  const assumed: number | null = overview.assumedContextWindowInTokens;
  const isForEveryModel: boolean = turnedOffBy.includes("DISABLE_COMPACT");

  return [
    turnedOffBy.length > 0 && WORDING.turnedOffBy(turnedOffBy),
    isExtendedContextOff && WORDING.extendedContextOff,
    turnedOffBy.length === 0 &&
      percentageOfWindow !== null &&
      WORDING.percentage(formats.percentage(percentageOfWindow)),
    assumed !== null &&
      (isForEveryModel ? WORDING.assumedForEveryModel : WORDING.assumedForUnknownModels)(formats.count(assumed)),
    unknownModels > 0 && WORDING.unknownModels(formats.count(unknownModels), unknownModels === 1),
  ].filter((sentence: string | false): sentence is string => sentence !== false);
}

/**
 * Says what the window of a model needs beside what sets it: that it is another one than was set, what holds without any
 * setting where that differs, and whether the percentage applies. It is empty where the settings change nothing.
 */
export function linesOnWindow(
  { windowInTokens, adjustment, defaultWindow, percentageApplies }: ModelAutoCompact,
  formats: Pick<Formats, "count">,
): string[] {
  const defaultInTokens: number | null = defaultWindow?.tokens ?? null;

  return [
    adjustment !== null && WORDING.adjustments[adjustment],
    windowInTokens !== defaultInTokens &&
      WORDING.defaultWindow(defaultInTokens === null ? null : formats.count(defaultInTokens)),
    percentageApplies !== null && WORDING.percentageApplies[percentageApplies],
  ].filter((line: string | false): line is string => line !== false);
}

/**
 * Tells whether Claude Code is known to compact a little before a window is full. It does so unless the settings say otherwise,
 * and of a file that is in doubt or cannot be read, nobody knows what it sets.
 */
export function compactsNearTheEnd({
  file,
  turnedOffBy,
  percentageOfWindow,
}: Pick<AutoCompactOverview, "file" | "turnedOffBy" | "percentageOfWindow">): boolean {
  const isKnownWhatIsSet: boolean = file !== "doubtful" && file !== "unreadable";

  return isKnownWhatIsSet && turnedOffBy.length === 0 && percentageOfWindow === null;
}

/** Names the models of which the page shows their own context window, because nobody knows how much Claude Code uses of it. */
export function undocumentedModels({
  models,
  isExtendedContextOff,
  turnedOffBy,
  assumedContextWindowInTokens,
}: AutoCompactOverview): string[] {
  const isContextWindowSet: boolean =
    isExtendedContextOff || (assumedContextWindowInTokens !== null && turnedOffBy.includes("DISABLE_COMPACT"));

  return isContextWindowSet
    ? []
    : models
        .filter(({ defaultWindow }: ModelAutoCompact): boolean => defaultWindow === null)
        .map(({ name }: ModelAutoCompact): string => name);
}

/** Tells from when to when the defaults were read, or gives `null` when no default is known. */
export function daysOfDefaults(models: ModelAutoCompact[]): [string, string] | null {
  const days: string[] = models.flatMap(({ defaultWindow }: ModelAutoCompact): string[] =>
    defaultWindow === null ? [] : [defaultWindow.readOn],
  );
  // The days are written from the year to the day, so their order as texts is the order of time.
  const [first]: (string | undefined)[] = days.toSorted();
  const last: string | undefined = days.toSorted().at(-1);

  return first === undefined || last === undefined ? null : [first, last];
}
