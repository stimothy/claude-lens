---
id: "G0004"
area: Database
summary: "A server that is already running goes on writing when a newer server migrates the database, because it checks the version of the tables only when it opens the file."
priority: C3
foundBy: Raider
createdAt: 2026-12-24T10:59:26Z
---

# An older server goes on writing after a newer one migrated

## Impact

Two versions of the tool can run against one database: the older one opened it first, and the newer one then migrated it. The older server does not notice and goes on writing with statements that were written for the earlier tables. With one migration nothing can go wrong. From the second migration on, it can write rows that the newer tables do not expect, or fail on every write.

## Details

`openDatabase` refuses a database that is newer than the code, but only when it opens the file. Nothing checks the version again while a server runs, and [Database and configuration](../design/0006-database-and-configuration.md) does not say so. That document already requires a check that only one server runs before the database is opened, which the change that adds the HTTP server builds. That check closes this gap if it also holds across versions of the tool.

## Proposed fix

Have the check for a single server hold for every version of the tool, so that a newer server never opens the database while an older one runs, and say in the design document that the version of the tables is checked only at the start.
