---
id: "G0012"
area: Checks
summary: "What the reader does not understand in the small file beside the transcript of an agent is kept nowhere, so a change of that file by Claude Code goes unnoticed."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-24T15:24:23Z
---

# Problems of the small file of an agent

## Impact

The history counts, for each transcript, what the reader did not understand, so that a new version of Claude Code that changes the format shows up. The small file beside an agent's transcript, which names the type of the agent and what started it, has no such count. If its format changes, agents lose their type and their parent without any sign.

## Details

`saveAgentFiles` takes what the small files say and no problems. The table `reading_problem` hangs on a transcript file, and a small file is not one. [Session store](../design/0009-session-store.md#the-progress-of-a-file) describes the counts.

## Proposed fix

When the ingestion is built, have it report an unreadable small file in its own log at least. If a page later shows the problems of the reading, give the small files a row of their own in a later migration.
