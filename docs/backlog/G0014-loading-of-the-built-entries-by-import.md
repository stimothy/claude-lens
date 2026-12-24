---
id: "G0014"
area: Checks
summary: "No test fails when the check of the built entries loads them with `import()` instead of `require`, so a build that only one of the two ways can load would pass."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-24T17:33:04Z
---

# Loading of the built entries by `import()`

## Impact

`npm run test:build` loads what was built, so that a package whose built code cannot be loaded fails a check. How it loads decides what it proves. If the script were changed to load in another way, no test would notice, and the check could go on passing while proving less. Nothing is wrong with the script today.

## Details

`load-built-entries.mjs` loads each built entry with `require`. Replacing that with `await import()` fails no test of `load-built-entries.test.mjs`. The builder of the change that moved the slow work of that test out of its time limit found this while it tried mistakes, and it was so before that change. [Workspace and checks](../design/0004-workspace-and-checks.md) describes the check.

## Proposed fix

Decide which way of loading the check has to prove, with what the server and the CLI really do when they start. Then add a made-up entry to the test that only that way can load, or that only the other way can load, so that a change of the way fails.
