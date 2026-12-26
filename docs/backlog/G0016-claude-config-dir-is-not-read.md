---
id: "G0016"
area: Product
summary: "claude-lens reads only `~/.claude`, so a user who moves the folder of Claude Code with `CLAUDE_CONFIG_DIR` gets no new sessions and no running state."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-24T23:03:09Z
---

# `CLAUDE_CONFIG_DIR` is not read

## Impact

Claude Code keeps its transcripts and the marker files of its running sessions in `~/.claude`, unless the environment variable `CLAUDE_CONFIG_DIR` names another folder. claude-lens looks only in `~/.claude`. For a user who sets the variable later, the failure is silent: the sessions read before stay, no new session is ever kept, and every session shows as not running. Nothing on a page or in the terminal says why.

A user who has moved the folder before the first start gets an empty list, which says "No sessions yet. They appear here by themselves once Claude Code has written one." although there are sessions. When no folder `.claude/projects` is left in the home folder, the only sign is the sentence that there is none yet, which does not say that the tool looks nowhere else ([D0117](../decisions/2026-12-26.md#d0117-a-folder-of-transcripts-that-is-not-there-yet-is-a-state-and-no-problem)). `README.md` says that a moved folder is not found.

## Details

The Forgemaster of the session API found it while it proposed the reading of the marker files. The configuration takes the folder of Claude Code from the home folder alone, as [Database and configuration](../design/0006-database-and-configuration.md) describes. [Session API](../design/0013-session-api.md#whether-a-session-runs) names the limit. The variable is set in the environment of Claude Code, which need not be the environment in which the server starts.

## Proposed fix

Decide where the folder comes from: a setting `claudeFolder` in `settings.json`, the variable when the server sees it, or both. Until then, have the command line warn at a start when the variable is set and differs from `~/.claude`.
