---
id: "G0057"
area: Checks
summary: "The design document of the workspace and the checks has 310 lines, past the 300 at which a document is split."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T08:51:21Z
---

# The design document of the workspace and the checks is past 300 lines

## Impact

A long document is read less carefully, by people and by agents, and every agent that changes a check has to read all of it.

## Details

[Workspace and checks](../design/0004-workspace-and-checks.md) grew past 300 lines with the checks of the Python scripts. It covers the packages and how they reach each other, the checks of the TypeScript code, the tests of the whole flow, and the Python scripts.

## Proposed fix

Move the part on the Python scripts and their checks into a design document of its own, word for word, and mend the links, in a change of its own.
