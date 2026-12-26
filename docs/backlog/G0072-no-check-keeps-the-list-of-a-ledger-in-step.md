---
id: "G0072"
area: Checks
summary: "No check holds the list of decisions in the front matter of a ledger and the row of the ledger in the index in step with its entries, and both had stopped at D0133 while the ledger went on to D0151."
priority: C4
foundBy: Quartermaster
createdAt: 2026-12-26T19:34:15Z
---

# No check keeps the list of a ledger in step

## Impact

A reader who trusts the index of the ledgers, or the list at the top of a ledger, misses decisions. The registry and the entries themselves were right all the time, so no decision was lost.

## Details

The documentation rule has a ledger list its decisions in its front matter, and the index of the ledgers name them in a row. The Quartermaster added eighteen decisions to the ledger of 2026-12-26, from D0134 on, without changing either. Both are right again. Nothing would have noticed: the Markdown linter does not read front matter, and the test of the links leaves the records out.

The same holds for the other pairs that the rule keeps in step by hand: the registry and the entries of the ledgers, the index of the backlog and its files, the index of the questions and its files, and the index of the design documents and their front matter.

## Proposed fix

A test beside the test of the links that reads the records: every heading of a decision stands in the list of its ledger and in the range of the index, every standing decision has its row in the registry, and every file of the backlog and of the questions has its row with the same values. It adds no package.
