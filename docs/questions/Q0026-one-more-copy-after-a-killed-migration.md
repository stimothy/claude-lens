---
id: "Q0026"
area: Security
question: "Should the tool keep one more copy of the database after a start that was killed during its migration, so that the next update cannot remove the copy from before it?"
rank: R1
priority: P4
raisedBy: Assayer
createdAt: 2026-12-26T12:49:00Z
---

# One more copy after a killed migration

## Context

The Commander decided in [D0142](../decisions/2026-12-26.md#d0142-the-tool-keeps-the-newest-two-copies-of-the-database-from-before-a-migration) that the tool keeps the newest two copies of the database from before a migration. A copy keeps texts that were removed from the history, so how many copies stay is a decision on security, which only the Commander takes. [D0146](../decisions/2026-12-26.md#d0146-a-copy-of-the-database-is-marked-until-its-migrations-have-succeeded) names a case in which these rules remove the only good copy of a history. The question blocks nothing, because the documents say what a person does to be safe.

## Details

A start that is killed during its migration leaves a copy whose name ends in `.unconfirmed`. The next update removes that copy once its own new copy has passed its check. That is right as long as the database is still the same history, because the new copy then holds at least the same. It is wrong in two cases: when a new history was begun at the same version in between, and when an older copy was put back. Nothing tells the tool that either happened. The review showed both with the built code. Both need a killed start and then a step that a person takes by hand.

[Database and configuration](../design/0006-database-and-configuration.md#what-is-not-caught) says so, and tells the person to copy the unconfirmed file to another place inside the data folder first, where the tool never touches it.

## Options

- **A. Leave it as it is.** The tool keeps the newest two copies, and the document says what to do after a killed start. Nothing more is stored than D0142 allows. The Quartermaster suggests this option, because the case needs a kill and a step by hand, and every rule that would catch it keeps removed texts for longer.
- **B. Keep an unconfirmed copy until a person removes it.** The tool never removes a copy that a killed start left. It is the safest for the history, but the folder grows by one copy of the whole database with each killed start, and removed texts stay in them without a limit.
- **C. Keep one unconfirmed copy more.** The next update leaves the newest unconfirmed copy and removes only older ones. It closes the case for one killed start and holds at most one copy more than today.
