---
id: "G0005"
area: Product
summary: "Nobody knows which turn index Claude Code gives a prompt after a rewind. If it gives an earlier index again, the store drops that prompt and counts its calls towards the old turn."
priority: C3
foundBy: Raider
createdAt: 2026-12-24T10:59:26Z
---

# The turn index after a rewind is not known

## Impact

The store keys a turn by its agent and by Claude Code's index of the turn, and the earliest prompt with an index keeps the turn. If Claude Code gives an index a second time after the user rewinds a conversation, the later prompt is not stored and its calls count towards the earlier turn, without a sign. The figures of the session stay right, and the figures per turn are wrong.

## Details

In 14 real transcripts with 847 prompts the index never went down and never came back, but none of them holds a rewind: no row is followed by two prompts that each start a turn. So the case was never seen. Nothing keeps a history yet, and a later migration can still rebuild the table of turns, so the gap has to be closed before the tool first saves real sessions.

## Proposed fix

Make a session with a rewind, and compare the turn index of the two prompts that follow the same row. If the index comes back, key a turn by its prompt and not by its index, in the migration that the change before ingestion adds.
