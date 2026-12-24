---
id: "G0012"
area: Checks
summary: "What the reader does not understand in the small file beside the transcript of an agent is counted in memory only, so the history cannot show that Claude Code has changed that file."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-24T15:24:23Z
---

# Problems of the small file of an agent

## Impact

The history counts, for each transcript, what the reader did not understand, so that a new version of Claude Code that changes the format shows up. The small file beside an agent's transcript, which names the type of the agent and what started it, has no such count in the history. The ingestion counts what it did not understand in these files and shows it in its status, by name and with the number of files, for as long as the server runs. If the format changes, agents lose their type and their parent, and the only sign is in that status.

## Details

`saveAgentFiles` takes what the small files say and no problems. The table `reading_problem` hangs on a transcript file, and a small file is not one. [Session store](../design/0009-session-store.md#the-progress-of-a-file) describes the counts.

## Proposed fix

The change that builds the server shows the count from the status of the ingestion. If a page later shows the problems of the reading from the history, give the small files a row of their own in a later migration.
