---
id: "G0019"
area: Pricing
summary: "The charge for a web search is in no cost, so the cost of a session that searched the web is too low."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-25T01:05:42Z
---

# The charge for web searches is in no cost

## Impact

A web search is charged for by the search and not by tokens. The cost that claude-lens works out covers the tokens of a call only, so a session that searched the web cost more than any page says. The list of sessions marks such a cost as "at least" and names the number of searches, so the figure does not mislead, but it stays too low.

## Details

The review of the list of sessions found that nothing held the missing charge. [D0043](../decisions/2026-12-24.md#d0043-the-cost-of-a-call-covers-its-tokens-only) left the charge to a later change. The history keeps the number of web searches of each call, and the routes hand it on. Whether real transcripts hold a number above zero has not been looked at. [Pricing](../design/0005-pricing.md) says what the cost covers.

## Proposed fix

Add the price of a web search to the model catalog, with its date like every price, and add the charge of the searches to the cost of a call. The BITE has no place for a charge without tokens, so decide first whether the cost may then differ from the BITE times the base price. Then take the mark for web searches off the page.

The mark for web searches is decided in two places of the web app, `packages/web/src/sessions/session-figures.ts` for the list and the facts and `packages/web/src/sessions/details/over-time/doubts-over-time.ts` for the charts and their table, so take it out of both.
