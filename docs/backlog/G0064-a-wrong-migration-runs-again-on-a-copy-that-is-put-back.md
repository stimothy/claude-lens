---
id: "G0064"
area: Database
summary: "A merged migration that destroys rows destroys them again in a copy that is put back, before any later correction runs, and a merged migration is never changed."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-26T12:47:52Z
---

# A wrong migration runs again on a copy that is put back

## Impact

No migration that destroys rows is merged, so nothing is lost today. If one ever is, the copy from before it saves the rows only as long as an older version of the tool runs on it: the newest version would run the same migration on the copy and destroy them again.

## Details

The server copies the database before a migration, and a person can put the copy back. The migrations of the newest version then run on it again, in their order. A correction can only be a later migration, because a merged migration is never changed, moved or removed, and it runs after the wrong one. For a migration that only shapes rows wrongly, the later one can mend them. For one that deletes rows or overwrites a column, nothing is left to mend. [Database and configuration](../design/0006-database-and-configuration.md) says so, and that the older version goes on with the copy until this is decided.

## Proposed fix

Decide when it happens, with the wrong migration at hand. The likely answer is one named exception to the rule: the wrong migration is replaced by one that does nothing, and a later one brings a database that ran the wrong one and a database that did not to the same form. Building a way to take rows out of a copy is the alternative.
