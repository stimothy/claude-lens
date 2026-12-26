---
id: "G0063"
area: Database
summary: "A stored progress of a file that cannot be read back stops the reading of every session at every new try, not only the reading of that file."
priority: C3
foundBy: Assayer
createdAt: 2026-12-26T12:11:49Z
---

# A stored progress that cannot be read stops the whole reading

## Impact

Nothing that is known leads there today. If a stored progress could not be read back, the tool would read no session at all until the history is removed, and the list would stay as it was without saying why.

## Details

When the ingestion goes on with a file in its middle, it reads the stored progress of that file. A progress that cannot be read back, such as one with a number that the database returns in another form than it was given, ends the run with `ProgressMismatchError`, and the next run meets the same file again. The review of the change that counts the turns on after a rewind met it with a turn number near the largest whole number, which that change now refuses in the reader. The handling itself, in `packages/server/src/ingestion/ingestion-service.ts`, was there before and is unchanged.

## Proposed fix

Let a progress that cannot be read count for its own file only: read that file again from its start, or leave it out with a problem that the reading reports, and go on with the other files. Decide which with a test that stores such a progress on purpose.
