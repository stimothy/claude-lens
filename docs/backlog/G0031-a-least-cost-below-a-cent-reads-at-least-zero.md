---
id: "G0031"
area: Product
summary: "A cost that is at least some amount below a cent reads at least $0.00 in the list, among the facts of a session and in the table of its growth, which says nothing."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-25T12:08:24Z
---

# A least cost below a cent reads at least zero

## Impact

A cost that is sure and below a cent reads "< $0.01". A cost in doubt of the same size reads "at least $0.00", which is true of every session and can stand in the table right below a row that reads "< $0.01".

## Details

The same code writes the cost in the list, among the facts and in the captions of the charts, and the table writes its column as a whole. [Session pages](../design/0016-session-pages.md) describes the figures. The wording is part of the look, which the Commander decides.

## Proposed fix

Write a least cost below a cent with as many digits as it needs to differ from zero, such as "at least $0.004", in all of these places at once.
