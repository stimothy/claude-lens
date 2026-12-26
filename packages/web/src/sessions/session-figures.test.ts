import { expect, test } from "vitest";

import { aSession, anotherUsage } from "../api/session-list.test-helper";
import { Formats } from "../figures";
import { biteOf, doubtsOf, textOfTotal } from "./session-figures";
import { SessionSummary, SessionUsage } from "@claude-lens/contract";

const FORMATS = new Formats("en-US", "UTC");

test("a BITE that can be higher is rounded down, with every digit and in short", (): void => {
  const session: SessionSummary = aSession({ usage: anotherUsage({ bite: 1_239_000.6, callsWithoutPrice: 1 }) });

  expect(biteOf(session, FORMATS)).toEqual({ text: "1,239,000", isLeast: true });
  expect(textOfTotal("bite", 1_239_000.6, true, FORMATS)).toBe("at least 1.23M");
});

test.each<[number, Partial<SessionUsage>, string]>([
  [1, { callsWithoutPrice: 1 }, "1 call has no known price."],
  [2, { callsWithoutPrice: 2 }, "2 calls have no known price."],
  [9, { callsWithoutPrice: 1 }, "1 call has no known price, so the cost and the BITE are higher than shown."],
  [9, { callsWithoutPrice: 3 }, "3 calls have no known price, so the cost and the BITE are higher than shown."],
  [9, { callsInDoubt: 1 }, "The usage of 1 call is not fully understood."],
  [9, { callsInDoubt: 2 }, "The usage of 2 calls is not fully understood."],
  [9, { webSearches: 1 }, "The charge for 1 web search is not in the cost."],
  [9, { webSearches: 1200 }, "The charge for 1,200 web searches is not in the cost."],
])(
  "a session of %i calls with %o says so in one sentence",
  (calls: number, usage: Partial<SessionUsage>, doubt: string): void => {
    expect(doubtsOf(aSession({ calls, usage: anotherUsage(usage) }), FORMATS, [])).toEqual([doubt]);
  },
);
