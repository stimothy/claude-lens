---
id: "0006"
title: Database and configuration
description: "Where the tool keeps its files and who may read them, what the user can set, how only one server at a time uses the history, how the server opens its SQLite database, how migrations bring the tables up to date, and how a copy from before a migration is made, kept and put back."
createdAt: 2026-12-24T08:04:10Z
updatedAt: 2026-12-26T13:07:22Z
---

# Database and configuration

Claude Code deletes its transcripts after 30 days, so the tool keeps a history of its own in an SQLite database. This document explains where that database lives, what the user can set, how the database is opened and how its tables change over time. Two topics of the server do this: `configuration` and `database`. [Session store](0009-session-store.md) describes the tables. The start-up code that uses the two is described in [HTTP server](0012-http-server.md).

## The data folder

Everything the tool keeps is in the folder `.claude-lens` in the user's home folder. The history is the file `history.db` in it. The file `settings.json` holds what the user has set, and `server.lock` lets [only one server at a time](#one-server-at-a-time) use the folder. Once the tables of a history that is in use have changed, the folder `backups` holds [copies of the database](#the-copy-before-a-migration) from before. While a server runs, `server.json` says [where it is found](0012-http-server.md#where-a-running-server-is-found). A server in the background writes to `server.log`, whose older entries stand in `server.log.1`, as [the log](0014-command-line.md#the-log) explains.

`placesIn` works these places out from the home folder that it is given. `readConfiguration` adds what the user has set and returns both as a typed object, `Configuration`. The two are apart so that a mistake in the settings keeps nobody from [stopping a server](0014-command-line.md) or asking for its state. The places also name the folder in which Claude Code keeps its files, `.claude` in the same home folder, which the tool only reads. What it takes from the [settings of Claude Code](0020-settings-of-claude-code.md) there is not part of the configuration, because it changes nothing about the tool. Neither function reads an environment variable, so a folder that the user has moved with `CLAUDE_CONFIG_DIR` is not found. They create nothing. The start-up code of the server and the command line call them and hand the result on, so a test can pass a temporary folder instead. A home folder that is empty or relative is refused, because the history would otherwise land in whatever folder the server was started from. Node.js reports such a home folder when the variable `HOME` is empty.

### The settings

The user can write a file `settings.json` into the folder. It holds a JSON object, and there is one setting so far:

| Setting | What it sets | Allowed values | Without it |
| --- | --- | --- | --- |
| `port` | The port that the server listens on | A whole number from 1024 to 65535 that [browsers accept](#ports-that-browsers-refuse) | 25367 |

The tool never writes this file, and works without it. A byte order mark at its start, which some editors write, is passed over. A file that cannot be read, holds no JSON object or gives a known setting a wrong value stops the start with a message that names the file, because the server would otherwise do something else than the user asked for. A setting that is not known is only a warning, because a newer version of the tool may have added it, and an older one that refused to start would lose history.

#### Ports that browsers refuse

Browsers open no page at certain ports, because other services that a page could attack usually listen there. The [Fetch standard](https://fetch.spec.whatwg.org/#port-blocking) lists them, and 19 of them can be set here, such as 6000. A server would start on such a port, but nobody would see its pages, so the start is refused with a message that says why. The list stands in [port.ts](../../packages/server/src/configuration/port.ts), and `checkPort` there is the one check of a port that a person names, in the settings or [for one start](0014-command-line.md#starting). Node.js follows the same rules, so a test fails when the list names a port that `fetch` of Node.js would ask. It does not notice a port that is missing from the list. All ports from 1024 up were compared once by hand, with Node.js 24.18.

### Who may read it

The history can hold private text, so only the user may read it. SQLite creates its files so that every user of the computer can read them. The folder therefore protects them: `createDataFolder` gives it the mode 700, which lets nobody but its owner in. The folder `backups` in it gets the same mode.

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
    compare -->|"database is not newer"| leftovers["DatabaseBackup confirms or removes the copies that a killed server has left"]
    leftovers --> pending{"migrate looks for missing migrations"}
    pending -->|"all, the database is new"| run
    pending -->|"some, the database is older"| copy{"DatabaseBackup copies the database and checks the copy"}
    copy -->|"there is no checked copy"| refuse
    copy -->|"the copy is whole"| run["migrate runs the missing migrations and checks the references"]
    pending -->|"none"| commit["migrate ends the transaction and turns foreign keys on"]
    run --> commit
    commit --> confirm["DatabaseBackup confirms the new copy, if there is one, and removes older ones"]
    confirm --> journal["openDatabase turns write-ahead logging on"]
```

- **Waiting for a lock.** When another program holds a lock on the database, SQLite waits before it reports an error. While `openDatabase` runs, it waits up to 5 seconds, because nothing else needs the server yet and the other program may be about to end. Each step waits for itself, so a start that meets several locks can take longer. The command line works out from these 5 seconds [how long it waits for an answer](0014-command-line.md#finding-the-running-server), as twice as long. The connection that `openDatabase` returns waits up to 250 milliseconds, because [the whole server stands still](0011-ingestion.md#the-thread-and-the-write-lock) meanwhile. Whatever writes has to repeat its transaction later when it does not get the lock. A caller can name another wait.
- **Write-ahead logging.** SQLite writes changes to a second file first, the log, so another program can read the history while the server writes. While the database is in use, the files `history.db-wal`, which is the log, and `history.db-shm` can therefore stand beside it. The setting is stored in the database file, so it is made only after the version is known to fit. [A route](0020-settings-of-claude-code.md#what-the-route-answers) tells how large the database and its log are, without opening either.
- **Moving the log.** SQLite moves the log into the database file after a commit with which the log has reached a certain size, and the server stands still while it does. `openDatabase` sets this size, `wal_autocheckpoint`, to 200 pages of 4 KB instead of the usual 1,000, so that each time takes less. The setting holds for the connection.
- **Turning write-ahead logging on.** This is the one step for which SQLite does not wait while another connection writes. It matters when two connections create the same database at once, which the lock on the folder rules out for two servers. `openDatabase` therefore waits for the lock with a transaction that changes nothing, and then tries again. It gives up after about 5 seconds in all.
- **Overwriting what is removed.** `openDatabase` sets `secure_delete`, as [the next section](#what-is-removed) explains. The setting holds for the connection and changes nothing in the file, so it can stand before the migrations, which may remove something too.

### What is removed

When a value is replaced or deleted, SQLite by default only marks its place as free. The old bytes stay in the database file until something else is written there. The history holds texts that the user may want gone, so every connection that `openDatabase` returns has the setting `secure_delete` at `ON`, and SQLite fills the place with zeros. The setting `FAST` would not do, because it leaves the bytes of whole pages that become free. The connection that only looks at the version does not have the setting, because it cannot write.

The setting does not reach everything:

- **The log.** The change is written to the log first, and the database file still holds the old bytes until SQLite moves the log into it. It does this by itself once the log has grown to about 0.8 MB, and when the last connection closes. The log can hold the old text too, from the time that it was saved. Moving the log does not clear it: its bytes stay until SQLite writes over them or removes the log, as it does when the last connection closes.
- **Copies from moved rows.** When SQLite moves rows from one page to another to make room, it leaves their old bytes in the unused part of the page. When such a text is removed later, only its current place is overwritten. In a trial with the real store and 30,606 removed texts, 17 of them were still found in the file, against 1,136 without the setting. `VACUUM`, which writes the whole file anew, removed these as well. Nothing runs it on the history itself.
- **The copies from before a migration.** A [copy](#the-copy-before-a-migration) holds the four kinds of [text](0009-session-store.md#texts) as they were on its day, and keeps them after the history has replaced or erased them. It is written with `VACUUM`, so the remains that the points above describe are not in it. A removed text can stay in a copy until two further migrations have run, however long that takes. Whoever wants it gone earlier [deletes the copies](#which-copies-are-kept).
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

`migrate` refuses a database that is in use when it is not given what makes the [copy](#the-copy-before-a-migration). A test of a migration therefore hands it the `DatabaseBackup` that `aBackupOf` in [database-backup.test-helper.ts](../../packages/server/src/database/backup/database-backup.test-helper.ts) makes, and runs as a user's start does.

### All or nothing

All missing migrations run in a single transaction. If one fails, SQLite undoes them all and `migrate` throws a `MigrationError`, which names the migration and carries the error of SQLite as its cause. The older version of the tool can still use the database then. The transaction takes the write lock before it reads the version, so a second connection that migrates at the same time waits and finds the migrations done. Two servers never do so, because of [the lock on the folder](#one-server-at-a-time). The transaction still guards the database, because nothing makes every other program take that lock.

### The copy before a migration

A migration that succeeds and is wrong cannot be undone by its transaction, and Claude Code deletes its transcripts after 30 days, so what it damages may be gone for good. Before any migration runs on a database that has a version above zero, `DatabaseBackup` in [database-backup.ts](../../packages/server/src/database/backup/database-backup.ts) therefore copies the database into the folder `backups` in the data folder. A new database has nothing to lose and gets no copy.

**The copy is what the migrations begin with.** `migrate` takes the write lock and reads the version, and only then has the copy made, through a second connection that can only read. SQLite refuses to make a copy inside a transaction, but it lets another connection make one while the first holds the lock and has written nothing. So the version is read once, and no program can write between the copy and the first migration. This works with write-ahead logging and without it.

**How it is made.** SQLite's `VACUUM INTO` writes a new file with everything that the database holds, also what is still only in the log. The path is handed over as a value and never becomes a part of the SQL text. The name of a copy tells the version that the database had and the time in UTC, such as `history-at-version-7-2026-12-26T09-40-00Z.db`.

**The name also tells how far a copy has come.** There are three forms:

| Ending of the name | What it says | How long it has it |
| --- | --- | --- |
| `.db.unfinished` | The copy is being written or checked, and nobody should use it | Until it has passed its check |
| `.db.unconfirmed` | The copy is whole and checked, but the migrations after it are not known to have succeeded | Until they have succeeded |
| `.db` | The migrations after it have succeeded, so the copy is confirmed | As long as it is [kept](#which-copies-are-kept) |

SQLite would write into an empty file that already has the name, and a renamed file replaces any other. `DatabaseBackup` therefore looks first whether one of the three names is taken, and then makes no copy.

**A copy passes its check** when SQLite's `quick_check` finds nothing and the copy has the same version as the database. The quick check finds a broken page and an index with too many or too few entries, but not a wrong value in an index, which only the full check of SQLite finds. `VACUUM INTO` takes the entries of an index over as they are, so a copy has such a value only when the history had it before, and is then as good as the history was. The full check would refuse to migrate a history for such an old fault, and takes six times as long.

**Without a checked copy, no migration runs.** The start then ends with a `BackupError`, and the tables, the rows and the version stay as they were. Its message says in fixed words why there is no copy and what to do: the database is damaged, the copy did not pass its check although the database does, its name is taken, the disk is full or the folder cannot be written to. SQLite copies many kinds of damage without an error, so when a copy does not pass, `DatabaseBackup` also checks the database itself, still under the lock, to tell the two apart. It does not do so before the copy, because a slightly damaged database can still give a sound copy. Any other failure is named by the number and the words of SQLite or the code of the system. The message of SQLite itself is never shown, because it quotes the path.

**How long it takes.** On a made-up database of 692 MB, the copy took 13 seconds and the quick check 4. On one of 540 MB, on a machine whose memory still held much of the file, they took 3 to 7 seconds and 1.5. A year is [expected to bring](0009-session-store.md#size-and-time) about 957 MB, for which the two would take about 25 seconds. The server says nothing and answers nothing meanwhile, as during a migration, and [a start in the background](0014-command-line.md#in-the-background) may report that it still starts. Beside the copy, the disk needs room for the migration itself.

**What the user hears.** Once the migrations have succeeded, the server [writes one line](0012-http-server.md#what-the-server-writes) that says where the copy is, with its final name.

#### Which copies are kept

The newest two confirmed copies are kept. Once the migrations after a new copy have succeeded, `DatabaseBackup` gives it its final name and removes every older confirmed one but the newest before it. When the migrations fail and are undone, it removes the copy that it has just made, because the database is what it was, and the confirmed copies stay. Otherwise each new try would leave a copy.

**A server that is killed can leave an unfinished or an unconfirmed copy.** The next start puts this in order as soon as it knows the version of the database, also when there is nothing to migrate:

1. It confirms every unconfirmed copy whose version is below that of the database. The migrations after such a copy have succeeded, and only the renaming was cut off. The older confirmed copies then go as after any other migration.
2. It removes what is unfinished, with the journal that SQLite leaves beside it.
3. If there is something to migrate, it makes a new copy. Once that has passed its check, it removes every other unconfirmed copy, whatever its version.

An unconfirmed copy at the version of the database stays until the third step. The migrations after it were undone, so as long as the database is still the same history, the new copy holds at least the same. [What is not caught](#what-is-not-caught) tells when it is not.

**How many copies there can be.** Each is about as large as the database. With two confirmed copies to begin with, these are the most:

| What happened | Files that stay | Files at once in the next start that migrates |
| --- | --- | --- |
| No start was killed | 2 | 3 |
| One start was killed while it made or checked the copy | 3, one of them unfinished | 3 |
| One start was killed while it migrated | 3, one of them unconfirmed | 4 |
| Any number of starts were killed in these ways | 4: two confirmed, one unconfirmed and one unfinished | 4 |

There is one exception. A start that is killed in the instant between a renaming and the removals right after it leaves one more file each time, without a fixed limit.

**How long they stay** depends on the kind:

- An unfinished copy goes at the next start that can read the version of the database and knows it, also one of an older version of the tool that makes copies.
- An unconfirmed copy goes when the next start that has something to migrate has checked its new copy. A start that has nothing to migrate leaves it, or confirms it when its migrations had succeeded.
- Confirmed copies beyond the newest two go when the next copy is confirmed.

Whatever was left, an update of the tables that goes well ends with at most two copies.

**Unconfirmed copies do not count among the two**, because starts that are killed would otherwise fill both places with the same state and push out the copies from before earlier migrations. No confirmed copy is removed for having the same version as a new one either. It can hold another history: after [the way back](#the-way-back), or when an older version of the tool has begun a new history, the database reaches the same version again.

`DatabaseBackup` renames and removes only files in `backups` whose whole name has one of the three forms, and nothing else that lies there. A copy that cannot be removed or renamed is written to the terminal or the log, and the start goes on. One that cannot be renamed stays unconfirmed, no older one goes for it, and the line about the copy gives the name that it has. The same holds when another file has the final name already, which only a person can have put there. It is not replaced, and the report names that file as what is in the way.

The copies can be deleted by hand at any time, one by one or with the folder `backups`. The history does not need them.

#### The way back

A person puts a copy back, because no command does. It takes these steps:

1. Stop the server with `claude-lens stop`.
2. Move `history.db` into a new folder inside the data folder, together with `history.db-wal`, `history.db-shm` and `history.db-journal`, whichever are there. **They belong together.** If one of them stayed, SQLite would replay it into the copy. That can bring the wrong migration back without an error, or leave a database that cannot be read. If one were deleted, the rows that a killed server saved last could be lost, because they stand only in the log. The new folder lies inside the data folder because that alone [keeps other users out](#who-may-read-it).
3. Copy the newest copy from before the damage from `backups` into the data folder and name it `history.db`. It is not the newest of all when an earlier update than the last one did the damage. A copy whose name ends in `.unconfirmed` is as good for this as any other, and one that ends in `.unfinished` is not. Copy the file rather than move it, so that it stays in `backups`. Whoever takes another one than the unconfirmed copy [saves that one first](#what-is-not-caught).
4. Go back to the version of claude-lens that ran before the copy was made, install and build it, and start it. The version that made the copy would migrate the database in the same wrong way again, and so would every later one that still holds the wrong migration. The [README](../../README.md#going-back-to-a-copy) has the commands for all of this, and for the return to the newest version once it is corrected.

The folder with the old files holds the same kinds of text as the history. It can be deleted when nobody needs it any more.

**What is lost.** The copy also holds how far each transcript was read by then, so the server reads on from there. Nothing is lost as long as Claude Code still has every transcript that was read after the copy was made. It deletes a transcript 30 days after its last change, unless its setting `cleanupPeriodDays` says otherwise. What counts is therefore when the server last ran before the copy was made, and not when the migration ran:

- **The server ran until shortly before.** All that the copy lacks was written about then or later, so nothing is lost for nearly 30 days after the copy was made.
- **The server had not run for some time.** The start that made the copy can then also read transcripts that are nearly 30 days old, and Claude Code can delete these a few days later. A copy that is put back after that lacks what was written to them since the server had last run.

What Claude Code no longer has can still stand in the database that was moved to the new folder, as far as the wrong migration has left it there.

**How a wrong migration is corrected.** The wrong one stays in the list, because of [the rule](#adding-a-migration), and a new one after it puts right what the wrong one did. That works for a database that has been through the wrong one and for a copy, which goes through both in one start. It works only as long as the wrong one has destroyed nothing. If it has, it destroys the same again in a copy that is put back, before the new one runs. The rule has no answer for that case, so it needs a decision of its own when it comes up. Until then, the older version of the tool goes on with the copy.

### Foreign keys

SQLite can change a table only in a few ways. For any other change, a migration creates a new table, copies the rows and drops the old one. With foreign keys enforced, dropping a table first deletes its rows, and with them every row that refers to them through `ON DELETE CASCADE`, without an error.

`migrate` therefore turns foreign keys off while it runs and on again afterwards. When it has run a migration, it checks that every row still refers to one that exists before it ends the transaction. If one does not, or if SQLite cannot check a reference because it points to a column that is not unique, `migrate` undoes everything and throws a `MigrationError`. A database that is up to date is not checked, because the check reads all of it.

### What is not caught

- **Two migrations with the same number.** The version is only a count. When two unmerged branches each add a different migration at the same place, and the real history is opened with one and then the other, the second sees nothing to do. Its tables are then missing, and only a later query fails.
- **A change of the version while a connection is open.** The version is checked only when the database is opened. What keeps a newer server from migrating the database under an older one is [the lock on the folder](#one-server-at-a-time) alone, so a program that opens the database for writing without it can do harm.
- **A migration that is wrong but does not fail.** The transaction protects against a failure and not against a mistake in the SQL. The tool does not notice the mistake. A person does, and has [the way back](#the-way-back) as long as the copy is kept.
- **A way back right after a kill between the migrations and the renaming.** When the server is killed exactly then, the copy is still unconfirmed although its migrations have succeeded. The next start of the same version of the tool confirms it. If a person goes [back](#the-way-back) to a copy of that version before any such start, the database is at the version of the unconfirmed copy again, so nothing tells that its migrations had succeeded. The copy then stays unconfirmed, and the next new copy removes it.
- **An unconfirmed copy that is the only good copy of an old history.** A start that is killed during its migration leaves such a copy. If a new history is then begun at the same version, or an older copy is put back, the database is no longer the history that the unconfirmed copy holds. Nothing tells the tool so, and the next update removes that copy once its own new copy is checked, even if the migrations of that update then fail. After a killed start, a person who wants to do either of the two therefore first copies the unconfirmed file out of `backups` to another place inside `.claude-lens`, under a name such as `copy-before-the-update.db`. The tool never touches it there.
- **A full disk and Windows.** Neither was tried with a copy. A disk that is full should end the start like any other failed copy.

## How it is tested

The tests of both topics use real files and real databases, so nearly all of them are integration tests. A file lies in a temporary folder that a test creates for itself and removes at its end. No test touches the user's home folder.

The [copy before a migration](#the-copy-before-a-migration) is tested with made-up migrations and with a database of the first version, and each damage to a copy is done to the real file between its writing and its check. A killed start is tested by leaving out the steps that it no longer reaches.

What happens when two connections open the database at the same time is tested without a second process and without depending on timing. [statement-interception.test-helper.ts](../../packages/server/src/database/statement-interception.test-helper.ts) lets a test stop at a chosen statement and act as the other connection at exactly that moment, through a second connection. The database of a killed server is made by copying its files while its connection is still open.
