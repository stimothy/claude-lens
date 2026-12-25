---
id: "G0030"
area: Product
summary: "Until the session answers again, its charts do not show a part that went missing, a web search added to a call that is already counted, or where exactly a call that was read late belongs."
priority: C4
foundBy: Raider
createdAt: 2026-12-25T12:08:24Z
---

# Doubts that the charts do not see before the session answers

## Impact

The charts learn from the answer for the session whether a part of the session is missing and whether a charge for web searches is unknown. While that answer is older than the calls that are drawn, because its request failed or it arrived before them, three things can be drawn as surer than they are, until the session answers again.

## Details

The charts already draw the cost dashed, and say "at least", from the first call that the answer for the session does not count. [Session pages](../design/0016-session-pages.md#how-a-session-grew) describes that. It leaves three cases, all read from the code and none seen to happen:

- **A part of the session that went missing** does not show before the session answers again. That holds for the BITE as well, and also when new calls came with it.
- **A web search that is added to a call that is already counted.** A call can stand in several rows of a transcript, and a later row replaces its counts, so the number of calls stays the same.
- **A new call that is earlier in time than calls that are counted,** such as one from the transcript of an agent that was read late. The end of the line and the caption are right, but the dashes begin too late.

Each needs a request for the session that fails, or an answer that is a moment behind, at the same time as one of these rare changes.

## Proposed fix

Have the answer for the calls over time carry its own doubts for the whole session: whether a part is missing, and whether there are web searches. The charts then need nothing from the answer for the session, and the page no longer has to compare the two.

That a missing part makes both totals doubtful and a web search only the cost is decided in `packages/web/src/sessions/details/over-time/doubts-over-time.ts` and once more in `packages/web/src/sessions/session-figures.ts`, so join the two when the charts get these doubts from another answer.
