---
id: "G0035"
area: Product
summary: "Every session shows a figure called BITE, and neither the pages nor the README say what it stands for or what it counts."
priority: C3
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# BITE is explained nowhere that a user looks

## Impact

BITE is one of the two main figures. Every user meets it on the first screen and cannot know what it means. The cost beside it is enough to go on with.

## Details

The list and the page of a session show "BITE" with a figure such as "36.1M". A chart, a column of its table and several notices use the word too. In a trial, neither page held an explanation, not even one that shows under the pointer. `README.md` does not hold the word. Only documents for developers explain it: [Pricing](../design/0005-pricing.md#bite-and-cost), [Architecture](../design/0001-architecture.md) and [D0011](../decisions/2026-12-24.md#d0011-bite-is-the-primary-figure-and-cost-follows-from-it).

The words on the page are the Commander's to change. [Q0012](../questions/Q0012-look-of-the-list-of-sessions.md) and [Q0013](../questions/Q0013-look-of-the-page-of-a-session.md) hold that, but do not raise this point.

## Proposed fix

Add one or two sentences to "Using it" in `README.md`: BITE stands for Base Input Token Equivalent. It weights the tokens of a session by their price, as if all of them had been uncached input, so that sessions with different models can be compared.

Show one short line with the same meaning at least on the page of a session, with its text in `packages/web/src/sessions/wording.ts`. A text that shows only under the pointer does not reach people who use touch or the keyboard. The line belongs together with that of [G0036](G0036-cost-does-not-say-what-it-is.md). The sentences for `README.md` can go into one change with [G0037](G0037-readme-does-not-say-what-is-kept-or-how-to-remove-it.md), [G0045](G0045-readme-shows-no-way-without-npm-link.md) and [G0048](G0048-warnings-of-the-build-are-not-explained.md).
