---
id: "Q0025"
area: Security
question: "How long does the tool keep a copy of the database that it makes before a migration, given that the copy holds texts that the history has since replaced or erased?"
rank: R1
priority: P3
raisedBy: Proofmaster
createdAt: 2026-12-26T10:08:57Z
---

# How long a copy from before a migration is kept

## Context

Gap [G0003](../backlog/G0003-no-backup-before-a-migration.md) asks for a copy of the database before a migration runs, and no change may add a migration until it exists. The Quartermaster suggested a design, and a fresh Proofmaster attacked it and agreed on five conditions, which are all taken. One of them makes a part of the design the Commander's: a copy holds the initial prompt, the title, the recap and the description of every session as they were on its day, and it keeps them after the history has replaced or erased them. [D0068](../decisions/2026-12-24.md#d0068-removed-text-is-overwritten-in-the-database-file), which the Commander decided, has such a text overwritten in the database file. A copy is a new place where it stays.

## Details

The rest of the design is settled between the Quartermaster and the Proofmaster and is recorded with the answer. The copy is made with SQLite's `VACUUM INTO` into a folder `backups` in the data folder, which only the user can read, before any migration runs on a database that already has a version. It gets its final name only after it has passed a check, the start stops when no copy can be made, and a migration that fails and is undone removes the copy it just made. A copy can be as large as the database, which is about 1 GB after a year. Migrations are rare.

The build of the backup waits for this answer. Nothing that is planned next needs a migration.

## Options

- **A. Keep the newest two.** The tool removes an older copy when a new one has passed its check. A wrong migration that is noticed one release late can still be undone, a removed text lives on until two further migrations have run, and the copies that are kept take at most about twice the space of the database. While a new copy is made and checked, three exist for a moment.
- **B. Keep all of them.** The tool never removes a copy, so it never deletes anything of the history for good. A removed text stays until the user deletes the copies by hand, and each migration adds a file of up to the size of the database.
- **C. Keep only the newest one.** This leaves the smallest trace of removed text. A wrong migration that is found only after the next one cannot be undone.
- **D. Remove a copy some days after its migration.** This bounds the time and not the count. Claude Code deletes its transcripts after 30 days, so a copy matters most just when it would be removed.

The Quartermaster recommends A. It bounds the space, and it bounds for how many migrations a removed text stays, and still covers the likely case that a wrong migration is noticed late. It sets no limit in days: while no later migration runs, a copy stays, and with it what it holds. Whatever is chosen, the README and the design document of the database say that the copies exist, what they hold and how to delete them.
