---
id: "Q0006"
area: Security
question: "Does the database overwrite what it deletes, so that a removed text does not stay in unused parts of its file?"
rank: R1
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-24T10:59:26Z
---

# Overwriting deleted content in the database

## Context

D0015 has the history keep the initial prompt of a session. When that row of a transcript is read again, the store replaces the stored text, so a prompt that the user rewrote to remove a secret does not stay in the history. SQLite does not overwrite the old bytes when a value is replaced or deleted: they stay in unused parts of the database file until SQLite uses the space again. The same holds in a rarer case. The store keeps the text of the earliest prompt of the first turn that it has read so far. When it later reads an earlier prompt of that turn, it replaces the text, so a text that was not the initial prompt was on the disk for a time, and D0015 names no such text.

## Details

SQLite has the setting `secure_delete`, which fills deleted content with zeros. It costs some speed on every delete and update, which the tool would hardly notice. It does not reach the write-ahead log: a checkpoint copies the log into the database file without clearing the log, so the old content stays there until SQLite writes over it or removes the log, as it does when the last connection closes. It also does not help when the rewritten prompt gets a new row ID, because the store then takes it for another prompt and keeps the first. The data folder is open to the user alone under D0048, so the old bytes can be read only by the user or by a program that runs as the user. Both the setting and the replacing of a stored prompt are choices about what text of a session stays on the disk, so they are the Commander's alone. The answer is needed before the tool first saves real sessions.

## Options

- **A. Turn it on.** Every connection sets `secure_delete`. Removed text is gone from the database file as soon as the log is moved into it. The Quartermaster suggests this option, because it is cheap and the history holds text that the user may want gone.
- **B. Leave it off.** SQLite's default stays. Old bytes stay in the file until the space is used again, readable only by the user.
- **C. Turn it on and add a way to forget.** As A, with a later command that removes a session's text from the history on request. This is a feature of its own and would get its own change.
- **D. Never replace a stored prompt.** The first text that was stored for a session stays, also when an earlier prompt of the first turn is read later or the row is read again. No second text ever reaches the disk, but the stored text can then be the wrong prompt, and a secret that was removed from a transcript stays in the history.
