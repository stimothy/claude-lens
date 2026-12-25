---
id: "G0041"
area: Architecture
summary: "Two topics of the server read the kind of an SQLite failure from an error with code of their own, so a change of what Node.js puts into the error has to be made twice."
priority: C4
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# The kind of an SQLite failure is read in two places

## Impact

Nothing is wrong today. If a later Node.js names the number of a failure differently, one of the two places can be forgotten. Then a locked database is no longer known as locked, or a failure of the database is taken for a mistake in the code.

## Details

`packages/server/src/database/sqlite-failure.ts:14` and `packages/server/src/sessions/history-access.ts:27` both look for `errcode` in an error and take its lowest byte as the kind of the failure. This was read and not tried.

A third place, `packages/server/src/disclosure/closed-error.ts:158`, looks at the same field but is no copy. It decides what may be shown of an error. It therefore also demands the code `ERR_SQLITE_ERROR` and the fixed words, and it shows the whole number.

## Proposed fix

Put the function that gives the kind into a topic that both may import, such as `disclosure`, and use it in both files. It cannot come from `database`, because the linter lets only a repository import that topic, and `history-access.ts` is none. This is worth doing when one of the two files is changed anyway.
