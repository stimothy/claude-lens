---
id: "G0062"
area: Database
summary: "The design document of the session store has more than 300 lines, past the 300 at which a document is split."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T10:08:57Z
---

# The design document of the session store is past 300 lines

## Impact

A long document is read in parts or not at all, and its rules on copies and on queries are the ones that the next changes to the history have to follow.

## Details

`docs/design/0009-session-store.md` grew past 300 lines with the rules on copies of a transcript. The documentation rule asks to split a document at that length.

## Proposed fix

Move the copies of a transcript, with their known limits, into a design document of their own, in the change that mends the turns after a rewind or right after it.
