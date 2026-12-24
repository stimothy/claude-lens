---
id: "Q0006"
area: Security
question: "Does the database overwrite what it deletes, so that a removed text does not stay in unused parts of its file?"
rank: R1
priority: P4
raisedBy: Forgemaster
createdAt: 2026-12-24T10:59:26Z
---

# Overwriting deleted content in the database

## Context

D0015 has the history keep the initial prompt of a session. When that row of a transcript is read again, the store replaces the stored text, so a prompt that the user rewrote to remove a secret does not stay in the history. SQLite does not overwrite the old bytes when a value is replaced or deleted: they stay in unused parts of the database file until SQLite uses the space again.

## Details

SQLite has the setting `secure_delete`, which fills deleted content with zeros. It costs some speed on every delete and update, which the tool would hardly notice. It does not reach the write-ahead log, which keeps the old content until the log is next moved into the database file, and it does not help when the rewritten prompt gets a new row ID, because the store then takes it for another prompt and keeps the first. The data folder is open to the user alone under D0048, so the old bytes can be read only by the user or by a program that runs as the user. The setting is a choice about security, so it is the Commander's alone. Nothing waits for it.

## Options

- **A. Turn it on.** Every connection sets `secure_delete`. Removed text is gone from the database file as soon as the log is moved into it. The Quartermaster suggests this option, because it is cheap and the history holds text that the user may want gone.
- **B. Leave it off.** SQLite's default stays. Old bytes stay in the file until the space is used again, readable only by the user.
- **C. Turn it on and add a way to forget.** As A, with a later command that removes a session's text from the history on request. This is a feature of its own and would get its own change.
