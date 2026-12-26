---
id: "G0036"
area: Product
summary: "The pages show a cost without saying that it is worked out from the prices of the API, so somebody with a subscription can take it for money that was charged."
priority: C3
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The cost does not say what kind of amount it is

## Impact

Somebody with a subscription did not pay the amount that the page shows, and can be alarmed by it or report it wrongly. No figure is wrong.

## Details

The pages show "Cost" with an amount such as "$36.10", and above the chart "Cost so far". In a trial, no word on either page said what kind of amount this is. `README.md` says only that the server works out the cost "from the prices of Claude's models". [Pricing](../design/0005-pricing.md) says it in full, but only developers read that: "The cost is what the tokens cost at the prices of the API. For somebody with a subscription it is an estimate and not what they paid."

[G0019](G0019-charge-for-web-searches-is-in-no-cost.md) is about another limit of the cost, the charge for web searches.

## Proposed fix

Put the two sentences of the design document into "Using it" in `README.md`. In the web app, show one short line, such as "Cost is what the tokens cost at API prices, not what a subscription pays." It belongs together with the line of [G0035](G0035-bite-is-explained-nowhere-a-user-looks.md), and its words are the Commander's to change. The sentences for `README.md` can go into one change with [G0037](G0037-readme-does-not-say-what-is-kept-or-how-to-remove-it.md), [G0045](G0045-readme-shows-no-way-without-npm-link.md) and [G0048](G0048-warnings-of-the-build-are-not-explained.md).
