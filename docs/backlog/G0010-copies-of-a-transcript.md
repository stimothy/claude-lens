---
id: "G0010"
area: Database
summary: "A copy of a transcript, as a branched or resumed session makes one, can leave a history that depends on the order in which the files are read, and where the copy branched off is not kept."
priority: C3
foundBy: Assayer
createdAt: 2026-12-24T15:24:23Z
---

# Copies of a transcript

## Impact

Claude Code copies rows into a new transcript when a session is branched or resumed. D0064 keeps a copied fact with its first owner, which is right when the copy still names the original session. Four cases are not right yet, and each can show a session with a wrong title, a wrong owner of a fact, or facts counted in two sessions. No real copied transcript has been read so far, so how often they occur is not known.

## Details

- A copy whose rows name its own session gets its own turns, its own initial prompt and its own cost totals, so a total of the turns or of the cost totals over all sessions counts the copied ones twice. A copied call is stored once, because a call is known by the ID of its message: it stays with the session it was first saved for, so the order of reading decides and the calls can be split between the two sessions.
- The positions of rows in two different files are compared for titles, origins and agent types. A copy that still names the original session can hold back a newer title of the original.
- A row whose owner is in doubt, read before the certain row of the same call, can give the call an earlier time or a value that the certain row lacks. Read after it, it changes nothing.
- Where in the original a copy branched off is not kept, so a page cannot show the two as one tree.

[Session store](../design/0009-session-store.md#copies-of-a-transcript) states these limits.

## Proposed fix

First read one real branched session, one resumed session and one rewind, to see what Claude Code really writes. Then decide whether a title, an origin and a type need the file that their position belongs to, and whether a call needs a mark that it was copied. Either needs a third migration. Settle it before the tool first saves real sessions, together with gap G0005.
