---
id: "G0005"
area: Product
summary: "After a rewind, Claude Code gives a prompt a turn index that it has given before. The store then drops that prompt as the start of a turn and counts its calls towards the earlier turn."
priority: C3
foundBy: Raider
createdAt: 2026-12-24T10:59:26Z
---

# The turn index comes back after a rewind

## Impact

The store keys a turn by its agent and by Claude Code's index of the turn, and the earliest prompt with an index keeps the turn. After a rewind the later prompt is not stored as the start of a turn, and its calls count towards the earlier turn, without a sign. The figures of the session stay right, and the figures per turn are wrong. No page shows turns yet.

## Details

A real transcript with a rewind showed it, as the [study](../study/S0003-copies-and-rewinds-in-the-history.md#current-state) describes: two prompts that follow the same row carry the same index, and the rewound rows stay in the file. In that session four turns were stored instead of six. Only a rewind to the first prompt has been seen.

## Proposed fix

The second change of the study goes on counting when an index comes back, without a migration. A new reading then mends the stored turns while Claude Code still has the transcript. [D0137](../decisions/2026-12-26.md#d0137-after-a-rewind-the-history-goes-on-counting-the-turns) settles the rule.
