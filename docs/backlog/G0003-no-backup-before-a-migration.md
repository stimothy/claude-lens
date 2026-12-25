---
id: "G0003"
area: Database
summary: "No backup is taken before a migration, so a migration that succeeds and is wrong cannot be undone, and history older than 30 days cannot be read again from the transcripts."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-24T09:26:06Z
---

# No backup before a migration

## Impact

A migration that fails is undone as a whole. A migration that succeeds but is wrong, such as one that drops or rewrites the wrong rows, leaves the history damaged with no way back. Claude Code deletes its transcripts after 30 days, so older sessions cannot be read again. The server reads the transcripts when a person starts it, so a database can hold history from then on. The migrations that exist so far ran before any history was kept. The risk begins with the next migration.

## Details

The server brings the database up to date when it opens it, in one transaction, and keeps no copy of the file from before. The gap has to be closed before the next migration is added, because that one can run on a database that holds history, whatever it changes: one that only adds a table can damage what is there too, if its SQL is wrong. `node:sqlite` has a `backup` function, and SQLite has `VACUUM INTO`.

## Proposed fix

Before a migration that runs on a database that is not empty, copy the database into the data folder under a name with the version it had, and keep the newest few copies.
