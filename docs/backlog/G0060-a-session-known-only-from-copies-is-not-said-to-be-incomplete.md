---
id: "G0060"
area: Product
summary: "When only a branch was read and never its original, the original is listed with the copied calls alone, without a turn, a title or an initial prompt, and no answer says that most of it is missing."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-26T10:08:57Z
---

# A session known only from copies is not said to be incomplete

## Impact

The list can show a session with a few calls and a low cost that in truth was long and costly, when Claude Code had already deleted its transcript or the server never read it. Nothing on the page tells that the figures are a part.

## Details

A branch holds copies of the rows on the active chain of its original, and each belongs to the original. When the original itself is never read, it exists in the history only through these copies: it has the copied calls, starts at the first copied row, and has no turn, title, initial prompt or agent type. The answers of the [session API](../design/0013-session-api.md) mark a session as incomplete only for a part that could not be read or saved.

## Proposed fix

Store or work out that a session is known only from copies, and let the answers and the pages say so, as they do for an incomplete session. Working it out needs no migration: such a session has no row that is not a copy. That test alone would miss a session whose branch also holds the files of its agents, because Claude Code copies these files without the mark of a copy. This was followed in the documents and not built.
