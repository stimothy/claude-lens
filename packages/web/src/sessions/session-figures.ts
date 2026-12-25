import { Formats } from "../figures";
import { WORDING } from "./wording";
import { MissingPrice, PriceDoubts, SessionModel, SessionSummary } from "@claude-lens/contract";

/** A figure of a session that grows with its calls. */
export type GrowingFigure = "bite" | "costInDollars";

/**
 * The title of a session, or a name that is made from its ID. Neither Claude Code nor the server holds a title of nothing
 * but spaces back, and a link needs a text.
 */
export function titleOf({ id, title }: SessionSummary): string {
  return title === null || title.trim() === "" ? WORDING.untitled(id) : title;
}

/** The folder of the project of a session. The server hands on what a transcript names, also an empty text. */
export function projectOf({ project }: SessionSummary): string {
  return project === null || project.trim() === "" ? WORDING.unknownProject : project;
}

/** The names of the models that answered. The IDs of one model with and without a date have the same name. */
export function modelsOf({ models }: SessionSummary): string {
  const names = new Set(models.map(({ id, name }: SessionModel): string => name ?? id));

  return names.size === 0 ? WORDING.noneYet : [...names].join(", ");
}

/** What a session has cost, with "at least" when it can have cost more. */
export function costOf(session: SessionSummary, formats: Formats): string {
  const { costInDollars, webSearches }: SessionSummary["usage"] = session.usage;
  if (hasNoPriceAtAll(session)) {
    return WORDING.unknown;
  }

  // The charge for a web search comes without tokens, so the server leaves it out of the cost, but the BITE is whole.
  return textOfTotal("costInDollars", costInDollars, isLeastFigure(session) || webSearches > 0, formats);
}

/** The BITE of a session, with "at least" when it can be higher. */
export function biteOf(session: SessionSummary, formats: Formats): string {
  const { bite }: SessionSummary["usage"] = session.usage;
  if (hasNoPriceAtAll(session)) {
    return WORDING.unknown;
  }

  return textOfTotal("bite", bite, isLeastFigure(session), formats);
}

/** Writes the total of a figure, with "at least" and never rounded up when it can be higher. */
export function textOfTotal(figure: GrowingFigure, total: number, isLeast: boolean, formats: Formats): string {
  if (figure === "bite") {
    return isLeast ? WORDING.atLeast(formats.shortRoundedDown(total)) : formats.short(total);
  }

  return isLeast ? WORDING.atLeast(formats.dollarsRoundedDown(total)) : formats.dollars(total);
}

/** Whether one of the calls that are counted has no sure price, so that both of their totals can be higher. */
export function hasUnsurePrice({ callsWithoutPrice, callsInDoubt }: PriceDoubts): boolean {
  return callsWithoutPrice > 0 || callsInDoubt > 0;
}

/**
 * Says why the figures of a session can be too low, or why there are none.
 *
 * @param session - The session as the server told of it.
 * @param formats - Writes the numbers.
 * @param missingPrices - Why calls have no price, where that is known.
 */
export function doubtsOf(session: SessionSummary, formats: Formats, missingPrices: MissingPrice[] = []): string[] {
  const { callsWithoutPrice, callsInDoubt, webSearches }: SessionSummary["usage"] = session.usage;
  const doubts: string[] = [];

  if (session.isIncomplete) {
    doubts.push(WORDING.incomplete);
  }
  if (callsWithoutPrice > 0) {
    const sayWithoutPrice: typeof WORDING.someWithoutPrice = hasNoPriceAtAll(session)
      ? WORDING.allWithoutPrice
      : WORDING.someWithoutPrice;
    doubts.push(
      [
        sayWithoutPrice(formats.count(callsWithoutPrice), callsWithoutPrice === 1),
        ...reasonsOf(missingPrices, formats),
      ].join(" "),
    );
  }
  if (callsInDoubt > 0) {
    doubts.push(WORDING.notUnderstood(formats.count(callsInDoubt), callsInDoubt === 1));
  }
  if (webSearches > 0) {
    doubts.push(WORDING.searchesNotInCost(formats.count(webSearches), webSearches === 1));
  }

  return doubts;
}

function reasonsOf(missingPrices: MissingPrice[], formats: Formats): string[] {
  const reasons: string[] = missingPrices.map(({ unknown, calls }: MissingPrice): string =>
    WORDING.propertyOfCalls(WORDING.unknownProperty[unknown], formats.count(calls), calls === 1),
  );

  return reasons.length === 0 ? [] : [WORDING.notInPriceList(reasons)];
}

function hasNoPriceAtAll({ calls, usage }: SessionSummary): boolean {
  return calls > 0 && usage.callsWithoutPrice === calls;
}

function isLeastFigure({ usage, isIncomplete }: SessionSummary): boolean {
  return isIncomplete || hasUnsurePrice(usage);
}
