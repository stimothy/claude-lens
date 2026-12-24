---
id: "Q0003"
area: Product
question: "What does a tool call cost when one API call holds several tool calls?"
rank: R3
priority: P4
raisedBy: Scout
createdAt: 2026-12-24T06:25:00Z
---

# Cost of a tool call

## Context

The Commander asked to track each tool call and skill call, what it cost, and how many land in the same API call. The seventh milestone shows these figures, so the question blocks nothing yet. Study S0001 raised it as its question 22.

## Details

The API reports tokens for a whole API call and not for the tool calls inside it. One call can ask for several tools at once, and the result of a tool is paid for as input of the next call. What must be decided is how the tool shows a cost for a single tool call without claiming an exactness it does not have.

The history of the first series keeps, for each tool call, its name, its skill and the sizes of its input and its result, so either option can be worked out later for old sessions too.

## Options

- **A. The whole call, with an estimate beside it.** Show the cost of the whole API call and how many tool calls share it, and beside it an estimate for each tool from the size of its input and its result, marked as an estimate. The Scout suggests this option.
- **B. An even split.** Divide the cost of the API call evenly among its tool calls. It is simple, but it says little about a single tool.
