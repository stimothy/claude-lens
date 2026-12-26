---
id: "G0010"
area: Database
summary: "A branched session copies rows of its original under its own name. The order in which the files are read then decides which session gets a copied call, so the calls, the cost and the turns of both can be wrong."
priority: C2
foundBy: Assayer
createdAt: 2026-12-24T15:24:23Z
---

# Copies of a transcript

## Impact

A session that was branched, and its branch, can each show a wrong number of calls, a wrong cost and a wrong context, depending on whether the server was running when the branch was made. The sums over both sessions are right. The cost of a session is a figure that the tool exists for, and nothing on a page tells that it is wrong, so the priority is C2.

## Details

A real branched session showed it, as the [study](../study/S0003-copies-and-rewinds-in-the-history.md#current-state) describes with its figures. The rows of a copy name the branch and keep the IDs of the original, and D0064 keeps a copied call with the session it was first saved for. A server that is started after the branch reads the branch first and gives it the calls of the original.

- The branch also starts at the start of the original, stores the turns of the original as its own, and counts the agents whose files were copied into its folder.
- Two kinds of row and five fields that Claude Code writes around a copy and an agent are not known to the reader.
- Where in the original a copy branched off is not stored. It is the last copied row.
- A resumed session has not been seen.

[Session store](../design/0009-session-store.md#copies-of-a-transcript) states the limits as they were known before.

## Proposed fix

The first change of the study builds [D0136](../decisions/2026-12-26.md#d0136-a-branched-session-shows-only-its-own-calls-and-a-copied-row-belongs-to-the-session-it-was-copied-from): a copied row belongs to the session it was copied from, and gives nothing that is known by its place in a file. That needs no migration. The row of the branch point needs one, which waits for gap [G0003](G0003-no-backup-before-a-migration.md). Question Q0024 asks what happens to history that is stored wrongly already.
