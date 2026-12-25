import { GrowingFigure } from "../../session-figures";
import { WORDING } from "../../wording";
import { SessionDetails } from "@claude-lens/contract";

/** The calls that a total counts. */
export interface CountedCalls {
  /** How many they are, from the first call of the series on. */
  callsSoFar: number;
  /** Whether one of them has no sure price, so that both totals can be higher. */
  isUnsure: boolean;
}

/**
 * Says why the total of a figure can have been higher at a moment. Without a reason, it is sure.
 *
 * @param figure - Which of the two totals.
 * @param session - The session as a whole, which knows of doubts that no single call shows.
 * @param calls - The calls that the total counts.
 */
export function doubtsOfTotal(figure: GrowingFigure, session: SessionDetails, calls: CountedCalls): string[] {
  const { isIncomplete, usage }: SessionDetails = session;
  const { callsSoFar, isUnsure }: CountedCalls = calls;
  // The calls over time have an answer of their own, which can know of calls that this answer for the session does not.
  const hasUncheckedCalls: boolean = usage.webSearches === 0 && callsSoFar > session.calls;

  // Nobody knows when the first two happened, so they make a total doubtful from its start. The charge for a web search
  // comes without tokens, so it is missing in the cost and not in the BITE.
  return [
    ...(isIncomplete ? [WORDING.whyDashed.incomplete] : []),
    ...(figure === "costInDollars" && usage.webSearches > 0 ? [WORDING.whyDashed.webSearches] : []),
    ...(figure === "costInDollars" && hasUncheckedCalls ? [WORDING.whyDashed.uncheckedCalls] : []),
    ...(isUnsure ? [WORDING.whyDashed.unsureCalls] : []),
  ];
}
