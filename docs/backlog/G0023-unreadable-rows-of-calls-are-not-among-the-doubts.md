---
id: "G0023"
area: Product
summary: "A row of a call that the reading could not read is counted only as a row that was not understood, so the cost and the BITE of its session can be too low without saying 'at least'."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-25T06:22:15Z
---

# Unreadable rows of calls are not among the doubts

## Impact

The reading refuses the row of a call whose token counts are missing or do not add up, because a call that is missing and counted as a problem does less harm than one with a wrong number. Such a call then has no part in the cost and the BITE of its session. The list shows these figures as exact, and the page of the session only adds a sentence that some rows were not understood. A person can take a cost for whole that lacks a paid call.

## Details

The answer for one session holds one count, `rowsNotUnderstood`, for rows of an unknown kind and for rows that could not be read together, and the list gets no such count. The page can therefore not tell a call from a new kind of row that holds no figures, and saying "at least" for any of them would mark every session as soon as Claude Code writes a new kind of row. The history keeps how many rows of each kind could not be read in a file, but that kind alone does not tell a call: a line that is not JSON has no kind, and the row of a call has the same kind, `assistant`, as the row of an API error. [Session pages](../design/0016-session-pages.md#the-page-of-a-session) says what the page shows meanwhile, and [Transcripts](../design/0007-transcripts.md) when a row is refused.

## Proposed fix

Have the reading mark a row that could not be read as a call where it can tell, by more than the kind of the row, and have the server count these rows among the calls in doubt, for the list and for the page of a session alike, so that both say "at least". The page then needs its sentence only for the other rows.
