---
id: "G0055"
area: Database
summary: "An agent gets the earlier prompts of the user handed down as its first rows. The reader takes them for messages to the agent and for its start, so an agent starts too early and counts messages that nobody sent."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T08:38:48Z
---

# Forwarded prompts count as messages to an agent

## Impact

The stored start of an agent is the time at which the user wrote an earlier prompt, 50 seconds too early in the session that was looked at and likely far more in a long one. The agent also counts messages that nobody sent to it. No page shows either figure of an agent yet.

## Details

The transcript of an agent begins with `queued_command` rows that carry `forwardedIntent` and the time of the user's own prompt, as the [study](../study/S0003-copies-and-rewinds-in-the-history.md#current-state) describes. The reader does not know `forwardedIntent` and reads the rows as messages.

## Proposed fix

The first change of the study makes such a row one without a fact. A start only ever moves to an earlier time, so a start that is stored already stays wrong until the history is read afresh, which question Q0024 covers.
