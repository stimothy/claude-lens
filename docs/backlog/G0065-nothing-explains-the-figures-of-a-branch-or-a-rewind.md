---
id: "G0065"
area: Product
summary: "Neither the README nor a page says that a branched session shows only what was done in it, that the calls of rewound turns still count, or that a session is a branch and of which one, so right figures can look as if calls were missing."
priority: C3
foundBy: Recruit
createdAt: 2026-12-26T13:17:58Z
---

# Nothing explains the figures of a branch or a rewind

## Impact

The figures of a branched or a rewound session are right, but a user cannot know why they are what they are. A branch shows fewer calls than the conversation that the user remembers, and a rewound session shows the cost of turns that are no longer part of the conversation. Both can look like a fault of the tool.

## Details

A branched session shows only its own calls and cost, and the rows that it copied belong to the session they were copied from. After a rewind, the calls of the turns that were rewound away still count, because they were paid for. Neither the README nor the list, the page of a session or the explanation of BITE and cost says so. A branch does not say that it is one, or of which session.

It differs from the gap on a session that is known only from copies, where the figures themselves are a part of the truth.

## Proposed fix

The smallest step is a sentence or two in the README and in the explanation of BITE and cost on the pages. Naming the original of a branch on its page needs a new field in the answers of the server, which fits the milestone that shows more of a session.
