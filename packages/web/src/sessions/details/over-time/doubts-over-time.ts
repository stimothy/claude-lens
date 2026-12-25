import { WORDING } from "../../wording";
import { SessionDetails } from "@claude-lens/contract";

/** A figure of a session that grows with its calls. */
export type GrowingFigure = "bite" | "costInDollars";

/**
 * Says why the total of a figure can have been higher at a moment. Without a reason, it is sure.
 *
 * @param figure - Which of the two totals.
 * @param session - The session as a whole, which knows of doubts that no single call shows.
 * @param hasUnsureCalls - Whether one of the calls that the total counts has no sure price.
 */
export function doubtsOfTotal(figure: GrowingFigure, session: SessionDetails, hasUnsureCalls: boolean): string[] {
  const { isIncomplete, usage }: SessionDetails = session;

  // Nobody knows when the first two happened, so they make a total doubtful from its start. The charge for a web search
  // comes without tokens, so it is missing in the cost and not in the BITE.
  return [
    ...(isIncomplete ? [WORDING.whyDashed.incomplete] : []),
    ...(figure === "costInDollars" && usage.webSearches > 0 ? [WORDING.whyDashed.webSearches] : []),
    ...(hasUnsureCalls ? [WORDING.whyDashed.unsureCalls] : []),
  ];
}
