---
id: "G0071"
area: Product
summary: "The reasons beside \"Unknown\" and the warning on the small file of an agent name what is missing in words of the program, and do not say what follows or what a user can do."
priority: C4
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# Two notices do not say what follows from them

## Impact

A user reads a notice, cannot tell whether something is wrong with their sessions, and finds no next step.

## Details

- **"Unknown".** Naming what is missing is as designed, and the ID of the unknown model stands under "Models". The text does not say that an update of claude-lens can bring a price, or what a "place of processing" is. By [Pricing](../design/0005-pricing.md) every real call that was seen names its place, so that reason met only made-up sessions in the trial.
- **The warning on the small file of an agent.** It reads like 'The part "spawnDepth" is unknown or missing' and names no consequence. The gap G0012 is about the same files, and about the count that the history lacks.

## Proposed fix

Add half a sentence to each reason of "Unknown". Add one sentence to the warning: the type, the description or the parent of an agent can be missing, no figure is wrong, and nothing needs doing.
