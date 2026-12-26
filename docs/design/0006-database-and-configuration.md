---
id: "0006"
title: Database and configuration
description: "Where the tool keeps its files and who may read them, what the user can set, how only one server at a time uses the history, how the server opens its SQLite database, and how migrations bring the tables up to date."
createdAt: 2026-12-24T08:04:10Z
updatedAt: 2026-12-26T08:26:34Z
---

# Database and configuration

Claude Code deletes its transcripts after 30 days, so the tool keeps a history of its own in an SQLite database. This document explains where that database lives, what the user can set, how the database is opened and how its tables change over time. Two topics of the server do this: `configuration` and `database`. [Session store](0009-session-store.md) describes the tables. The start-up code that uses the two is described in [HTTP server](0012-http-server.md).

## The data folder

Everything the tool keeps is in the folder `.claude-lens` in the user's home folder. The history is the file `history.db` in it. The file `settings.json` holds what the user has set, and `server.lock` lets [only one server at a time](#one-server-at-a-time) use the folder. While a server runs, `server.json` says [where it is found](0012-http-server.md#where-a-running-server-is-found). A server in the background writes to `server.log`, whose older entries stand in `server.log.1`, as [the log](0014-command-line.md#the-log) explains.

`placesIn` works these places out from the home folder that it is given. `readConfiguration` adds what the user has set and returns both as a typed object, `Configuration`. The two are apart so that a mistake in the settings keeps nobody from [stopping a server](0014-command-line.md) or asking for its state. The places also name the folder in which Claude Code keeps its files, `.claude` in the same home folder, which the tool only reads. What it takes from the [settings of Claude Code](0019-settings-of-claude-code.md) there is not part of the configuration, because it changes nothing about the tool. Neither function reads an environment variable, so a folder that the user has moved with `CLAUDE_CONFIG_DIR` is not found. They create nothing. The start-up code of the server and the command line call them and hand the result on, so a test can pass a temporary folder instead. A home folder that is empty or relative is refused, because the history would otherwise land in whatever folder the server was started from. Node.js reports such a home folder when the variable `HOME` is empty.

### The settings

The user can write a file `settings.json` into the folder. It holds a JSON object, and there is one setting so far:

| Setting | What it sets | Allowed values | Without it |
| --- | --- | --- | --- |
| `port` | The port that the server listens on | A whole number from 1024 to 65535 that [browsers accept](#ports-that-browsers-refuse) | 25367 |

The tool never writes this file, and works without it. A byte order mark at its start, which some editors write, is passed over. A file that cannot be read, holds no JSON object or gives a known setting a wrong value stops the start with a message that names the file, because the server would otherwise do something else than the user asked for. A setting that is not known is only a warning, because a newer version of the tool may have added it, and an older one that refused to start would lose history.

#### Ports that browsers refuse

Browsers open no page at certain ports, because other services that a page could attack usually listen there. The [Fetch standard](https://fetch.spec.whatwg.org/#port-blocking) lists them, and 19 of them can be set here, such as 6000. A server would start on such a port, but nobody would see its pages, so the start is refused with a message that says why. The list stands in [port.ts](../../packages/server/src/configuration/port.ts), and `checkPort` there is the one check of a port that a person names, in the settings or [for one start](0014-command-line.md#starting). Node.js follows the same rules, so a test fails when the list names a port that `fetch` of Node.js would ask. It does not notice a port that is missing from the list. All ports from 1024 up were compared once by hand, with Node.js 24.18.

### Who may read it

The history can hold private text, so only the user may read it. SQLite creates its files so that every user of the computer can read them. The folder therefore protects them: `createDataFolder` gives it the mode 700, which lets nobody but its owner in.

It sets the mode every time it runs, and not only when it creates the folder. A folder that the user made by hand, or whose access was widened later, is closed again. On Windows the mode has no effect, and the folder has the access that Windows gives to a folder in the user's home folder.

## One server at a time

Two servers that use one database would do all work twice, and an older one would go on writing after a newer one has changed the tables. The start-up code therefore takes a lock before it opens the database, and holds it until the database is closed. `ServerLock` does this with an exclusive lock of SQLite on the file `server.lock`, which stays empty. The operating system frees the lock when the process ends, also when it crashes or is killed, so no lock is left behind for a person to remove.

A start waits up to 3 seconds for the lock. This is longer than a server that stops gives its open requests, so a server can be started while the last one ends. `startServer` works the wait out from that time, as 1 second more, so the two change together, and hands it to `ServerLock`, which has no wait of its own. After those 3 seconds, the start is refused with a message that another server already runs. Only a lock that is held means this. Any other error of SQLite, such as a damaged file, is reported as itself.

A lock file that can only be read stops the start with a message of its own. SQLite opens such a file for reading only, and would then lock nothing without an error. `ServerLock` therefore also writes to the file after it has begun the lock, which fails there. The write is never committed, so the file stays empty.

Four rules keep the lock whole:

- **Nothing but `ServerLock` ever opens `server.lock`**, not even to read it or to copy it. On macOS and Linux, a process loses all its locks on a file as soon as it closes that file anywhere.
- **Whether a server runs is asked of its [health](0012-http-server.md#health-and-stop)**, never of the lock.
- **Whatever opens the database for writing holds the lock**, also a program that is not the server.
- **The file and the way it is locked never change.** Servers of all versions have to agree on them, or two of them could run together.

SQLite puts a file `server.lock-journal` beside the lock while it is held. A copy of the data folder leaves out both files, because they hold nothing.

## Opening the database

`openDatabase` opens the file with `node:sqlite`, which is built into Node.js, and creates it if it is missing. It returns the connection, which only a repository may use, as [Import boundaries](0004-workspace-and-checks.md#import-boundaries) explains. The following diagram shows what happens in which order.

```mermaid
flowchart TD
    look["openDatabase reads the version through a connection that cannot write"] --> first{"openDatabase compares the versions"}
    first -->|"database is newer"| refuseFirst["openDatabase refuses, and changes neither the database file nor its log"]
    first -->|"database is not newer, or could not be read"| open["openDatabase opens or creates the file for writing, and turns overwriting on"]
    open --> lock["migrate turns foreign keys off, starts a transaction and reads the version again"]
    lock --> compare{"migrate compares the versions"}
    compare -->|"database is newer after all"| refuse["migrate refuses, and openDatabase closes the file"]
    compare -->|"database is older"| run["migrate runs the missing migrations and checks the references"]
    compare -->|"same version"| commit["migrate ends the transaction and turns foreign keys on"]
    run --> commit
    commit --> journal["openDatabase turns write-ahead logging on"]
```

- **Waiting for a lock.** When another program holds a lock on the database, SQLite waits before it reports an error. While `openDatabase` runs, it waits up to 5 seconds, because nothing else needs the server yet and the other program may be about to end. Each step waits for itself, so a start that meets several locks can take longer. The command line works out from these 5 seconds [how long it waits for an answer](0014-command-line.md#finding-the-running-server), as twice as long. The connection that `openDatabase` returns waits up to 250 milliseconds, because [the whole server stands still](0011-ingestion.md#the-thread-and-the-write-lock) meanwhile. Whatever writes has to repeat its transaction later when it does not get the lock. A caller can name another wait.
- **Write-ahead logging.** SQLite writes changes to a second file first, the log, so another program can read the history while the server writes. While the database is in use, the files `history.db-wal`, which is the log, and `history.db-shm` can therefore stand beside it. The setting is stored in the database file, so it is made only after the version is known to fit. [A route](0019-settings-of-claude-code.md#what-the-route-answers) tells how large the database and its log are, without opening either.
- **Moving the log.** SQLite moves the log into the database file after a commit with which the log has reached a certain size, and the server stands still while it does. `openDatabase` sets this size, `wal_autocheckpoint`, to 200 pages of 4 KB instead of the usual 1,000, so that each time takes less. The setting holds for the connection.
- **Turning write-ahead logging on.** This is the one step for which SQLite does not wait while another connection writes. It matters when two connections create the same database at once, which the lock on the folder rules out for two servers. `openDatabase` therefore waits for the lock with a transaction that changes nothing, and then tries again. It gives up after about 5 seconds in all.
- **Overwriting what is removed.** `openDatabase` sets `secure_delete`, as [the next section](#what-is-removed) explains. The setting holds for the connection and changes nothing in the file, so it can stand before the migrations, which may remove something too.

### What is removed

When a value is replaced or deleted, SQLite by default only marks its place as free. The old bytes stay in the database file until something else is written there. The history holds texts that the user may want gone, so every connection that `openDatabase` returns has the setting `secure_delete` at `ON`, and SQLite fills the place with zeros. The setting `FAST` would not do, because it leaves the bytes of whole pages that become free. The connection that only looks at the version does not have the setting, because it cannot write.

The setting does not reach everything:

- **The log.** The change is written to the log first, and the database file still holds the old bytes until SQLite moves the log into it. It does this by itself once the log has grown to about 0.8 MB, and when the last connection closes. The log can hold the old text too, from the time that it was saved. Moving the log does not clear it: its bytes stay until SQLite writes over them or removes the log, as it does when the last connection closes.
- **Copies from moved rows.** When SQLite moves rows from one page to another to make room, it leaves their old bytes in the unused part of the page. When such a text is removed later, only its current place is overwritten. In a trial with the real store and 30,606 removed texts, 17 of them were still found in the file, against 1,136 without the setting. `VACUUM`, which writes the whole file anew, removed these as well. Nothing runs it.
- **The disk.** What the file system or the disk itself keeps of a file that was overwritten or removed is out of reach.

### Writing to the database

**Every transaction that writes begins with `BEGIN IMMEDIATE`.** A plain `BEGIN` takes the write lock only at the first statement that writes. When the transaction has read something before that, and another connection is writing or has written meanwhile, SQLite does not wait. It reports `database is locked` at once. `BEGIN IMMEDIATE` takes the lock before anything is read, and waits for it.

The function `inWriteTransaction` keeps this rule. It runs the work that it is given in such a transaction, and undoes everything when the work throws an error. The work cannot be asynchronous, because the transaction ends when the function returns, and the linter refuses such work. A call inside another one fails and leaves the outer transaction to its own work.

Use it for every write. The linter refuses SQL text that begins or ends a transaction outside the topic `database`, as [Workspace and checks](0004-workspace-and-checks.md#the-linter) explains. It does not see several writes that stand in no transaction at all.

### A database that is newer than the code

The installed tool is a checkout of this repository, so an older version can meet a database that a newer one has already changed. `openDatabase` then throws a `DatabaseNewerThanCodeError`, which names both versions and asks the user to update the tool and build it again.

A refused database keeps every table, row and setting. Neither `history.db` nor its log changes by a single byte, except in the two rare cases at the end of this section. The bytes stay the same also when a newer server was killed and its last changes are only in the log. A connection that can write would move them into `history.db` when it closes. The version is therefore read first through a connection that cannot write. Such a connection does not wait for one that is writing, so the user gets this error and not one about a lock. SQLite may still create or rewrite `history.db-shm`, which holds no data, and leave an empty `history.db-wal`. The next server that uses the database and stops normally removes both.

The first look never stops a start by failing. It cannot open a file that does not exist yet, and it cannot recover a database when a write was cut off before write-ahead logging was on, such as its first migration. The normal opening does both, and then checks the version again inside its transaction. This second check refuses a newer database that the first look let pass, and the bytes of the files can then change:

- **Another connection makes the database newer between the two looks, or a lock keeps the first look from reading it.** No server can do this, because [only one at a time](#one-server-at-a-time) gets as far as opening the database. A program that does not keep to the lock can. The database is closed by a connection that can write, so SQLite may move the log into `history.db`. No table, row or setting changes.
- **A write of a newer server was cut off before write-ahead logging was on.** SQLite first recovers the database, as any opening that can write does, and then it is refused. The tables, rows, settings and version are those from before the write that was cut off.

## Migrations

A migration is one step that changes the tables or the rows in them. It holds a description and its SQL as text. All of them stand in one ordered list, `MIGRATIONS` in [migrations.ts](../../packages/server/src/database/migrations.ts), and the first one creates the tables. The SQL is text in TypeScript because the compiler does not copy `.sql` files into the build.

The version of a database is the number of migrations it has been through, and SQLite keeps it in the database as `user_version`. `migrate` runs the ones after that number.

### Adding a migration

Add a migration at the end of the list. **Never change, move or remove one that is merged.** A database that has been through it would not run it again, so it would silently differ from a new one. Nothing checks this rule.

A migration contains no `BEGIN`, `COMMIT` or `ROLLBACK`, because it shares its transaction with the others.

### All or nothing

All missing migrations run in a single transaction. If one fails, SQLite undoes them all and `migrate` throws a `MigrationError`, which names the migration and carries the error of SQLite as its cause. The older version of the tool can still use the database then. The transaction takes the write lock before it reads the version, so a second connection that migrates at the same time waits and finds the migrations done. Two servers never do so, because of [the lock on the folder](#one-server-at-a-time). The transaction still guards the database, because nothing makes every other program take that lock.

### Foreign keys

SQLite can change a table only in a few ways. For any other change, a migration creates a new table, copies the rows and drops the old one. With foreign keys enforced, dropping a table first deletes its rows, and with them every row that refers to them through `ON DELETE CASCADE`, without an error.

`migrate` therefore turns foreign keys off while it runs and on again afterwards. When it has run a migration, it checks that every row still refers to one that exists before it ends the transaction. If one does not, or if SQLite cannot check a reference because it points to a column that is not unique, `migrate` undoes everything and throws a `MigrationError`. A database that is up to date is not checked, because the check reads all of it.

### What is not caught

- **Two migrations with the same number.** The version is only a count. When two unmerged branches each add a different migration at the same place, and the real history is opened with one and then the other, the second sees nothing to do. Its tables are then missing, and only a later query fails.
- **A change of the version while a connection is open.** The version is checked only when the database is opened. What keeps a newer server from migrating the database under an older one is [the lock on the folder](#one-server-at-a-time) alone, so a program that opens the database for writing without it can do harm.
- **A migration that is wrong but does not fail.** The transaction protects against a failure and not against a mistake in the SQL. No copy of the database is made before it is migrated, and history that is older than the transcripts cannot be read again.

## How it is tested

The tests of both topics use real files and real databases, so nearly all of them are integration tests. A file lies in a temporary folder that a test creates for itself and removes at its end. No test touches the user's home folder.

What happens when two connections open the database at the same time is tested without a second process and without depending on timing. [statement-interception.test-helper.ts](../../packages/server/src/database/statement-interception.test-helper.ts) lets a test stop at a chosen statement and act as the other connection at exactly that moment, through a second connection. The database of a killed server is made by copying its files while its connection is still open.
