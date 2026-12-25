---
id: "G0011"
area: Product
summary: "Three kinds of rows that the reader understands give the history no fact: the start of a call, the link to a pull request and the move of a session to another folder."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-24T15:24:23Z
---

# Rows that give the history no fact

## Impact

A page cannot show that a call was started and never answered, which pull request a session opened, or that a session moved to another folder. None of the pages of the first series needs them.

## Details

The reader of the transcripts names these rows `call-started`, `pr-link` and `relocated`. The second migration gives them no table, because no page that is planned shows them, and D0065 lists what it does keep. What is not stored is lost when Claude Code deletes the transcript.

## Proposed fix

Decide with the pages of the third milestone, which show a session in depth, whether any of the three is shown. If so, add its table in a migration of its own before that page is built.
