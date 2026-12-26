---
id: "G0066"
area: Product
summary: "The page that says what BITE and the cost mean does not say that BITE counts in input tokens of the session's own model, or that the cost is BITE times the price of that model, so two sessions with the same BITE and different costs look like a fault."
priority: C3
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# The page of meanings does not connect BITE and cost

## Impact

A user sees two sessions with the same BITE and different costs, reads that sessions "can be compared whatever their model", and takes one figure for wrong. Both are right.

## Details

In the trial two sessions of 43,836 BITE cost $0.13 and $0.22, and a check gave 9,510 BITE as $0.03 with Sonnet 4.6 and $0.05 with Opus 4.6. The page leaves out that the yardstick is an input token of the model itself. The relation that the Commander stressed when BITE was decided, that the cost is BITE times the price of the model, is missing on the page and in `README.md`.

## Proposed fix

Say both on the page and in `README.md`, with one example of two models.
