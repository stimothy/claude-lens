---
id: "G0037"
area: Product
summary: "The README does not say how to remove the command that npm link has added for the whole computer."
priority: C4
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The README does not say how to remove the command

## Impact

Somebody who wants to be rid of the tool can remove its history with `README.md`, but has to find out alone how to remove the command.

## Details

`README.md` says what the history keeps and how to remove it. It does not say how to remove the command `claude-lens`, which `npm link` has added for the whole computer.

`npm uninstall --global claude-lens` should remove it. Nobody has tried this: an agent may not, because it writes outside the project.

## Proposed fix

Have a person try the command once. Then add one sentence to "What it keeps, and how to remove it" in `README.md`.
