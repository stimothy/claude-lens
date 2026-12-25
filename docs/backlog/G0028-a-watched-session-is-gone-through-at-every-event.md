---
id: "G0028"
area: Product
summary: "While a page shows a running session, each event makes the server go through all calls of that session twice, once for its facts and once for its charts, which takes more than a second at each event for a session of 50,000 calls."
priority: C3
foundBy: Quartermaster
createdAt: 2026-12-25T11:12:06Z
---

# A watched session is gone through at every event

## Impact

A page that shows a running session asks again at each event that names it, at most once a second. The server then goes through all calls of the session for the session as a whole and once more for the calls over time, and a second page with the same session adds a pass of its own. For a session with very many calls this is work at every event, on the computer that the session itself runs on: where the two passes take longer than the second between two events, the server works on that session without a pause for as long as the page is open. Closing the page ends it.

## Details

[Session API](../design/0013-session-api.md) has the measurements: one pass took about 0.1 s for a session of 5,000 calls, about 0.6 s for one of 50,000, and about 18 s for one of 2 million. It also says what is remembered: the figures of the session as a whole are remembered until something of it is saved, the calls over time are not.

## Proposed fix

Remember the calls over time like the figures and work out only what was added since, or let the page ask less often than the events come while a session runs.
