---
id: "B0013"
area: Database
summary: "A session whose ID holds half a surrogate pair keeps its old figures after a save, because the save notes the ID as the transcript has it and the database gives it back as another text."
priority: C4
foundBy: Assayer
createdAt: 2026-12-26T22:27:45Z
---

# A session ID with half a surrogate pair leaves the figures old

## Impact

Only a transcript that was made or damaged by hand is affected, because Claude Code writes no such ID. For such a session the list and its page show too few calls, tokens and cost after a save, without a sign. The history itself is right, and a restart of the server shows the right figures.

## Details

A text with half a surrogate pair, such as the escape `\ud800` in a line of a transcript, is no valid text. SQLite stores it and gives it back with the half replaced by U+FFFD. A save notes for the figures which sessions it changed, by the ID as the row of the transcript has it, while the figures are asked for and remembered by the ID as the database gives it back. The two never match, so what is remembered for the session is never dropped. With four saves of one call each, the session says 2, 2, 2 and 2 calls where 2, 3, 4 and 5 is right. It was so before the ledger of the calls was built, and the ledger did not make it worse. The same fault for the ID of an agent came with the ledger and was mended in the same change, in `changesNamedIn` of `packages/server/src/sessions/named-sessions.ts`.

## Proposed fix

Note the ID of the session in its well-formed form too, with `toWellFormed()`, where the sessions of a save are named, in `sessionsNamedIn` of the same file, with a test that expects the text as the database gives it back. Before that, check whether any other place compares an ID of a transcript with one read from the database.
