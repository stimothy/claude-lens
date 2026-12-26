---
id: "G0035"
area: Product
summary: "Every session shows a figure called BITE, and no page says what it stands for or what it counts."
priority: C3
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# BITE is explained nowhere that a user looks

## Impact

BITE is one of the two main figures. Every user meets it on the first screen and learns what it means only from `README.md`. The cost beside it is enough to go on with.

## Details

The list and the page of a session show "BITE" with a figure such as "36.1M". A chart, a column of its table and several notices use the word too. In a trial, neither page held an explanation, not even one that shows under the pointer. `README.md` explains it, and so do documents for developers: [Pricing](../design/0005-pricing.md#bite-and-cost), [Architecture](../design/0001-architecture.md) and [D0011](../decisions/2026-12-24.md#d0011-bite-is-the-primary-figure-and-cost-follows-from-it).

The words on the page are the Commander's to change. [Q0012](../questions/Q0012-look-of-the-list-of-sessions.md) and [Q0013](../questions/Q0013-look-of-the-page-of-a-session.md) hold that, but do not raise this point.

## Proposed fix

Show one short line with the meaning that `README.md` gives at least on the page of a session, with its text in `packages/web/src/sessions/wording.ts`. A text that shows only under the pointer does not reach people who use touch or the keyboard. The line belongs together with that of [G0036](G0036-cost-does-not-say-what-it-is.md).
