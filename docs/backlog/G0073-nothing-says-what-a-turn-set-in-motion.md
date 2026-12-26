---
id: "G0073"
area: Product
summary: "Nothing says what a turn set in motion: which turn started an agent, and what the agents that a turn started cost. On the axis of turns a call stands in the turn during which it was answered."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-26T20:31:57Z
---

# Nothing says what a turn set in motion

## Impact

A person who asks what one of their turns cost gets no answer for a session with many agents. On the axis of turns a turn is a stretch of time, and it holds the calls of agents that an earlier turn started. By the counts of real transcripts, about 38% of all calls stand in a turn that did not start them. The page says what a turn is there, so nothing is wrong, but the figure that the person may look for is missing.

## Details

The decision D0153 puts every call in the highest-ranked turn of the main conversation that had begun before the call was answered, which is the turn that had begun last wherever the starts of the turns rise with their ranks. Only that keeps one order on the axes of time, calls and turns. It leaves out what a turn set in motion: which turn started an agent, and what the agents that a turn started cost together.

The history has what this needs after a transcript is gone, where it knows the launch: an agent names the tool call that started it, the tool call names its call, and the call has its turn. It does not know every launch. An agent can lack the tool call that started it, and a tool call can lack its call, so for some agents the turn stays unknown and the page has to say so. Two more things make the figure less plain than it sounds. An agent gets later prompts from its parent, so the work for a later message belongs to another turn than the one that started the agent. And an agent can be started in a turn that was rewound later.

## Proposed fix

Show it in the fifth milestone, with the tree of the agents: for an agent the turn that started it, and for a turn the cost of the agents that it started. Name the three turns so that they can be told apart: the place by time, the agent's own turn and the turn that started the agent. The study of that milestone decides how later prompts to an agent and rewound turns count.
