import { expect, test } from "vitest";

import { aDetailedSession } from "../../../api/session-details.test-helper";
import { anotherUsage } from "../../../api/session-list.test-helper";
import { CountedCalls, doubtsOfTotal } from "./doubts-over-time";
import { SessionDetails } from "@claude-lens/contract";

const MISSING = "a part of this session is missing";
const NO_SURE_PRICE = "calls up to there have no sure price";
const SEARCHES = "the charge for web searches is not known";
const UNCHECKED = "the newest calls are not yet checked for web searches";
const SURE: SessionDetails = aDetailedSession();
const INCOMPLETE: SessionDetails = aDetailedSession({ isIncomplete: true });
const WITH_SEARCHES: SessionDetails = aDetailedSession({ usage: anotherUsage({ webSearches: 1 }) });
const WITH_BOTH: SessionDetails = { ...WITH_SEARCHES, isIncomplete: true };

test.each<[string, SessionDetails, boolean, string[], string[]]>([
  ["without a doubt", SURE, false, [], []],
  ["with calls without a sure price", SURE, true, [NO_SURE_PRICE], [NO_SURE_PRICE]],
  ["that is incomplete", INCOMPLETE, false, [MISSING], [MISSING]],
  ["with web searches", WITH_SEARCHES, false, [], [SEARCHES]],
  ["with every doubt", WITH_BOTH, true, [MISSING, NO_SURE_PRICE], [MISSING, SEARCHES, NO_SURE_PRICE]],
])(
  "the totals of a session %s say why they are least ones",
  (_: string, session: SessionDetails, isUnsure: boolean, ofBite: string[], ofCost: string[]): void => {
    const at: CountedCalls = { isUnsure, callsSoFar: session.calls };

    expect(doubtsOfTotal("bite", session, at)).toEqual(ofBite);
    expect(doubtsOfTotal("costInDollars", session, at)).toEqual(ofCost);
  },
);

test.each([
  ["no web search is known", SURE, [UNCHECKED]],
  ["there were web searches before", WITH_SEARCHES, [SEARCHES]],
])(
  "the cost is a least one from the first call on that the session does not count yet, where %s",
  (_: string, session: SessionDetails, ofCost: string[]): void => {
    const at: CountedCalls = { isUnsure: false, callsSoFar: session.calls + 1 };

    expect(doubtsOfTotal("costInDollars", session, at)).toEqual(ofCost);
    expect(doubtsOfTotal("bite", session, at)).toEqual([]);
  },
);
