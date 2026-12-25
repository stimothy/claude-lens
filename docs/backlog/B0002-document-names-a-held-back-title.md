---
id: "B0002"
area: Tooling
summary: "The design document of the session API says that a title can be missing because the reader held it back, but no reader holds a title back."
priority: C4
foundBy: Raider
createdAt: 2026-12-25T23:39:52Z
---

# A design document says that a title can be held back

## Impact

Somebody who reads the document can believe that titles are filtered before a page shows them, and build on that. Every title is shown as the transcript has it.

## Details

The table in [Session API](../design/0013-session-api.md#in-the-list), line 59 of the file, says of `title`: "`null` when there is neither, or when the reader held it back". The code never does the second:

- `packages/server/src/transcripts/rows/session/title-row.ts` hands on every title as it stands, and its fact cannot hold `null`.
- `packages/server/src/ingestion/sections/facts/session-facts.ts` passes the title on unchanged.
- `packages/contract/src/session-summary.ts` says only that the title is `null` without either.

The store does allow a title that is held back, and [Session store](../design/0009-session-store.md#texts) describes that rightly.

## Proposed fix

Delete ", or when the reader held it back" in line 59, and leave the session store document as it is.
