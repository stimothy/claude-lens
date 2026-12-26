import { Formats } from "../figures";
import { WORDING } from "./wording";
import { MissingPrice, PriceDoubts, SessionModel, SessionSummary } from "@claude-lens/contract";

/** A figure of a session that grows with its calls. */
export type GrowingFigure = "bite" | "costInDollars";

/** A figure of a session as a page writes it. */
export interface WrittenFigure {
  /** The amount, or a word when nobody knows it. */
  text: string;
  /** Whether the figure can be higher. Its amount is then rounded down, and a sign or a word before it has to say so. */
  isLeast: boolean;
}

/**
 * The title of a session, or a name that is made from its ID. Neither Claude Code nor the server holds a title of nothing
 * but spaces back, and a link needs a text.
 */
export function titleOf({ id, title }: Pick<SessionSummary, "id" | "title">): string {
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

/** What a session has cost. */
export function costOf(session: SessionSummary, formats: Formats): WrittenFigure {
  const { costInDollars, webSearches }: SessionSummary["usage"] = session.usage;
  if (hasNoPriceAtAll(session)) {
    return { text: WORDING.unknown, isLeast: false };
  }

  // The charge for a web search comes without tokens, so the server leaves it out of the cost, but the BITE is whole.
  const isLeast: boolean = isLeastFigure(session) || webSearches > 0;

  return { text: dollarsOf(costInDollars, isLeast, formats), isLeast };
}

/** The BITE of a session, with every digit. */
export function biteOf(session: SessionSummary, formats: Formats): WrittenFigure {
  const { bite }: SessionSummary["usage"] = session.usage;
  if (hasNoPriceAtAll(session)) {
    return { text: WORDING.unknown, isLeast: false };
  }

  const isLeast: boolean = isLeastFigure(session);

  return { text: isLeast ? formats.countRoundedDown(bite) : formats.count(bite), isLeast };
}

/** Writes the total of a figure for a sentence, the BITE short, with "at least" and never rounded up when it can be higher. */
export function textOfTotal(figure: GrowingFigure, total: number, isLeast: boolean, formats: Formats): string {
  if (figure === "bite") {
    return isLeast ? WORDING.atLeast(formats.shortRoundedDown(total)) : formats.short(total);
  }

  const cost: string = dollarsOf(total, isLeast, formats);

  return isLeast ? WORDING.atLeast(cost) : cost;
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
 * @param missingPrices - Why calls have no price, or nothing when all of them have one.
 */
export function doubtsOf(session: SessionSummary, formats: Formats, missingPrices: MissingPrice[]): string[] {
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

function dollarsOf(amount: number, isLeast: boolean, formats: Formats): string {
  return isLeast ? formats.dollarsRoundedDown(amount) : formats.dollars(amount);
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
