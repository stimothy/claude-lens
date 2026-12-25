---
id: "G0028"
area: Product
summary: "While a page shows a running session, each event makes the server go through all calls of that session twice, once for its facts and once for its charts, which can load the computer for a very long session."
priority: C4
foundBy: Quartermaster
createdAt: 2026-12-25T11:12:06Z
---

# A watched session is gone through at every event

## Impact

A page that shows a running session asks again at each event that names it, at most once a second. The server then goes through all calls of the session for the session as a whole and once more for the calls over time, and a second page with the same session adds a pass of its own. For a session with very many calls this is work at every event, on the computer that the session itself runs on.

## Details

No measurement with a very long session exists. [Session API](../design/0013-session-api.md) says what a request costs and what is remembered: the figures of the session as a whole are remembered until something of it is saved, the calls over time are not.

## Proposed fix

Measure a session with some ten thousand calls first. If it shows, remember the calls over time like the figures, or let the page ask less often than the events come while a session runs.
