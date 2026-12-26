import { ShownAnswer } from "../api";
import { Connection, isCutOff } from "../live";
import { ReadingActivity, ReadingState } from "@claude-lens/contract";

/** What a page can say of the reading at the moment: what it does, that its folder is missing, or that nothing is known. */
export type ReadingStanding = ReadingActivity | "missingFolder" | "notKnown";

/** Tells how the reading stands, from the last answer of the server and from how the page stands to it. */
export function standingOf(
  { answer, failure }: Pick<ShownAnswer<ReadingState>, "answer" | "failure">,
  connection: Connection,
): ReadingStanding {
  if (isCutOff(connection) || failure !== null || answer === undefined) {
    return "notKnown";
  }

  // A reading that is paused or stopped looks for nothing meanwhile, so what it says of itself is what counts then.
  const looksForTheFolder: boolean = answer.activity === "following" || answer.activity === "reading";

  return answer.transcriptsFolder === "missing" && looksForTheFolder ? "missingFolder" : answer.activity;
}
