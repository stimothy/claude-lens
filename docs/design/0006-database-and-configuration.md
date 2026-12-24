---
id: "0006"
title: Database and configuration
description: "Where the tool keeps its files and who may read them, how the server opens its SQLite database, and how migrations bring the tables up to date."
createdAt: 2026-12-24T08:04:10Z
updatedAt: 2026-12-24T08:04:10Z
---

# Database and configuration

Claude Code deletes its transcripts after 30 days, so the tool keeps a history of its own in an SQLite database. This document explains where that database lives, how it is opened and how its tables change over time. Two topics of the server do this: `configuration` and `database`. There are no tables yet, and no start-up code uses the two topics so far. Only their tests do.

## The data folder

Everything the tool keeps is in the folder `.claude-lens` in the user's home folder. The history is the file `history.db` in it. There are no settings yet.

`readConfiguration` works these places out from the home folder that it is given, and returns them as a typed object, `Configuration`. It reads no environment variable and creates nothing. The code that starts the server is meant to be the only caller and to hand the object on, so a test can pass a temporary folder instead. A home folder that is empty or relative is refused, because the history would otherwise land in whatever folder the server was started from. Node.js reports such a home folder when the variable `HOME` is empty.

### Who may read it

The history can hold private text, so only the user may read it. SQLite creates its files so that every user of the computer can read them. The folder therefore protects them: `createDataFolder` gives it the mode 700, which lets nobody but its owner in.

It sets the mode every time it runs, and not only when it creates the folder. A folder that the user made by hand, or whose access was widened later, is closed again. On Windows the mode has no effect, and the folder has the access that Windows gives to a folder in the user's home folder.

## Opening the database

`openDatabase` opens the file with `node:sqlite`, which is built into Node.js, and creates it if it is missing. It returns the connection, which only a repository may use, as [Import boundaries](0004-workspace-and-checks.md#import-boundaries) explains. The following diagram shows what happens in which order.

```mermaid
flowchart TD
    open["openDatabase opens or creates the file"] --> lock["migrate turns foreign keys off and starts a transaction"]
    lock --> compare{"migrate compares the versions"}
    compare -->|"database is newer"| refuse["migrate refuses, and openDatabase closes the file"]
    compare -->|"database is older"| run["migrate runs the missing migrations and checks the references"]
    compare -->|"same version"| commit["migrate ends the transaction and turns foreign keys on"]
    run --> commit
    commit --> journal["openDatabase turns write-ahead logging on"]
```

- **Waiting for a lock.** When another program holds a lock on the database, SQLite waits up to 5 seconds before it reports an error.
- **Write-ahead logging.** SQLite writes changes to a second file first, so another program can read the history while the server writes. While the database is in use, the files `history.db-wal` and `history.db-shm` can therefore stand beside it. The setting is stored in the database file, so it is made only after the version is known to fit.

### A database that is newer than the code

The installed tool is a checkout of this repository, so an older version can meet a database that a newer one has already changed. `openDatabase` then throws a `DatabaseNewerThanCodeError`, which names both versions and asks the user to update the tool and build it again. The file stays exactly as it was.

## Migrations

A migration is one step that changes the tables or the rows in them. It holds a description and its SQL as text. All of them stand in one ordered list, `MIGRATIONS` in [migrations.ts](../../packages/server/src/database/migrations.ts), which is empty until the first tables are added. The SQL is text in TypeScript because the compiler does not copy `.sql` files into the build.

The version of a database is the number of migrations it has been through, and SQLite keeps it in the database as `user_version`. `migrate` runs the ones after that number.

### Adding a migration

Add a migration at the end of the list. **Never change, move or remove one that is merged.** A database that has been through it would not run it again, so it would silently differ from a new one. Nothing checks this rule.

A migration contains no `BEGIN`, `COMMIT` or `ROLLBACK`, because it shares its transaction with the others.

### All or nothing

All missing migrations run in a single transaction. If one fails, SQLite undoes them all and `migrate` throws a `MigrationError`, which names the migration and carries the error of SQLite as its cause. The older version of the tool can still use the database then. The transaction takes the write lock before it reads the version, so when two servers start at once, the second one waits and finds nothing left to do.

### Foreign keys

SQLite can change a table only in a few ways. For any other change, a migration creates a new table, copies the rows and drops the old one. With foreign keys enforced, dropping a table first deletes its rows, and with them every row that refers to them through `ON DELETE CASCADE`, without an error.

`migrate` therefore turns foreign keys off while it runs and on again afterwards. Before it ends the transaction, it checks that every row still refers to one that exists, and otherwise undoes everything.

### What is not caught

- **Two migrations with the same number.** The version is only a count. When two unmerged branches each add a different migration at the same place, and the real history is opened with one and then the other, the second sees nothing to do. Its tables are then missing, and only a later query fails.
- **A migration that is wrong but does not fail.** The transaction protects against a failure and not against a mistake in the SQL. No copy of the database is made before it is migrated, and history that is older than the transcripts cannot be read again.

## How it is tested

The tests of both topics use real files and real databases, so nearly all of them are integration tests. A file lies in a temporary folder that a test creates for itself and removes at its end. No test touches the user's home folder. Two servers that start at the same time are not tested, because such a test would depend on timing.
