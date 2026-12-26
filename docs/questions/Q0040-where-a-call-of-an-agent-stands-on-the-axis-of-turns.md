---
id: "Q0040"
area: Product
question: "On the axis of turns, does a call of an agent stand in the turn that ran when it was answered, or in the turn that started the agent?"
rank: R3
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T19:07:10Z
---

# Where a call of an agent stands on the axis of turns

## Context

The charts of the third milestone can be drawn over turns. A turn is a turn of the main conversation ([D0057](../decisions/2026-12-24.md#d0057-a-turn-is-claude-codes-own-turn-and-a-queued-message-starts-none)), and that decision left open where the calls of an agent stand. Change 3 of [A session in depth](../study/S0004-a-session-in-depth.md) needs the answer.

## Details

Of 14,530 real calls of agents with a known launch, 54% were answered in a later turn of the main conversation than the one that started the agent, up to 65 turns later. The Quartermaster suggests option A, and settles it with a fresh Proofmaster attacking the suggestion once no decided work is left. What a turn set in motion fits the fifth milestone, which shows the tree of the agents.

## Options

- **A. In the turn that ran when it was answered.** The order of time holds on every axis, so one window serves all three and a running total only grows. A turn then also shows work that an earlier turn started.
- **B. In the turn that started the agent.** It tells what a turn set in motion. More than half of the agents' calls would stand before calls that came earlier, a window on turns would be none on time, and the total at a turn would still change hours later.
- **C. Not at all.** Turns show the main conversation alone, and most of the cost is missing.
