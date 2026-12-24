---
id: "Q0008"
area: Security
question: "Should the history also remove the rare copies of a removed text that SQLite's `secure_delete` leaves behind in the database file?"
rank: R1
priority: P4
raisedBy: Forgemaster
createdAt: 2026-12-24T15:24:23Z
---

# Left-over copies of removed text

## Context

D0068 has every connection overwrite what it removes. The change that built it tried the effect with the real store and found that a few removed texts are still in the database file afterwards. The Commander chose the setting on the word that removed text is gone from the file once the log is moved into it, which is not quite true.

## Details

When SQLite moves rows from one page to another, as it does while a table grows, it can leave the old bytes of a row in the page they came from. If that text is removed later, `secure_delete` overwrites its current place and not the old copy. In the trial, 17 of 30,606 removed texts were still in the file, against 1,136 without the setting. The old copy goes only when SQLite uses the page again. If it never does, the copy stays for as long as the file exists. The data folder is open to the user alone, so only the user or a program that runs as the user can read it. What text of a session stays on the disk is the Commander's alone to decide. Nothing waits for the answer.

## Options

- **A. Leave it.** The limit stays as [Database and configuration](../design/0006-database-and-configuration.md) states it. The Quartermaster suggests this option for now, because the copies are rare and can be read only by the user. It accepts that such a copy can stay for as long as the file exists.
- **B. Write the file anew at times.** The server runs SQLite's `VACUUM` now and then, such as at a start when the history is not in use. It removed the last copies in the trial. It blocks the server while it runs, took 12 ms for a small file and was not measured for a large history, and needs free disk space for a second copy of the file.
- **C. Only with a command that forgets.** `VACUUM` runs as part of a later command that removes a session's text from the history on request, which is a feature of its own.
