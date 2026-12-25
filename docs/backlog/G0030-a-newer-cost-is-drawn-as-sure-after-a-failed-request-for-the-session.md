---
id: "G0030"
area: Product
summary: "After a request for a session has failed while the requests for its calls over time still succeed, the chart draws a cost that came since as sure, although a web search among the new calls has an unknown charge."
priority: C4
foundBy: Raider
createdAt: 2026-12-25T12:08:24Z
---

# A newer cost is drawn as sure after a failed request for the session

## Impact

The charts learn from the answer for the session whether a charge for web searches is unknown and whether a part of the session is missing. When that request fails and the one for the calls over time succeeds, the charts grow on with the doubts of the older answer. A web search that was made since then adds to a solid line of the cost, without "at least". The captions say "until" in that state, and the notice at the top says that the request for the session failed.

## Details

It needs a server that answers one request for a session with an error and the next one for its calls rightly, which is rare. [Session pages](../design/0016-session-pages.md#how-a-session-grew) describes the state.

## Proposed fix

After a failed request for the session, compare the number of calls in the series with that of the last answer for the session, and draw the cost dashed from the first call that this answer does not cover, with a reason of its own below the chart. That covers new web searches, which come with new calls, and not a part of the session that was lost without a new call.
