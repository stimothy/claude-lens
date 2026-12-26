---
id: "G0065"
area: Product
summary: "A branched session does not say that it is a branch, or of which session, so its figures, which hold only what was done in it, can look as if calls were missing."
priority: C3
foundBy: Recruit
createdAt: 2026-12-26T13:17:58Z
---

# A branch does not say that it is one

## Impact

The figures of a branched session are right, but a user who does not know that the session is a branch sees fewer calls than the conversation that they remember. That can look like a fault of the tool.

## Details

A branched session shows only its own calls and cost, and the rows that it copied belong to the session they were copied from. The page that says what BITE and the cost mean and the README now say so, and they say that the calls of rewound turns still count. Nothing on the list or on the page of a session says that a session is a branch, or of which session.

It differs from the gap on a session that is known only from copies, where the figures themselves are a part of the truth.

## Proposed fix

Name the original of a branch on its page, with a link to it. That needs a new field in the answers of the server, which fits the milestone that shows more of a session.
