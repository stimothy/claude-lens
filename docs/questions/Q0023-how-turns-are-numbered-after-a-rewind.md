---
id: "Q0023"
area: Database
question: "After a rewind, does the history go on counting the turns, or is a turn known by its prompt and no longer by a number?"
rank: R3
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-26T08:38:48Z
---

# How turns are numbered after a rewind

## Context

After a rewind, Claude Code gives a prompt a turn index that it has given before, as the [study](../study/S0003-copies-and-rewinds-in-the-history.md#current-state) shows. The store knows a turn by its agent and that index, so the later prompt starts no turn and its calls count towards the earlier one. The figures of the session stay right, and the figures per turn are wrong. The second change of the study needs the answer.

## Details

The Quartermaster suggests a decision and a fresh Proofmaster attacks it, once no decided work is left. The Commander may answer first at any time. Only a rewind to the first prompt has been seen in a real transcript.

## Options

- **A. Go on counting.** When an index comes back, the turn gets the next number and every later turn moves with it. The store keeps what this needs already, so there is no migration, and a new reading mends the turns that are stored wrongly. The number of a turn then differs from Claude Code's own after a rewind.
- **B. Know a turn by its prompt.** This is cleaner in the table and keeps Claude Code's own index beside it. It needs a migration, which gap G0003 holds back, and gives no other figure than A.

The Forgemaster that read the real transcripts recommends A, and so does the Quartermaster.
