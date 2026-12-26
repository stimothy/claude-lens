---
id: "G0051"
area: Checks
summary: "Three tests of the launcher fail when the temporary folder of the system lies inside the checkout, because their made-up projects then find the installed packages of the checkout."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T00:53:55Z
---

# Tests of the launcher fail with a temporary folder inside the checkout

## Impact

Only somebody who sets `TMPDIR` to a folder inside the checkout is affected, such as an agent that keeps everything of a job in one place. The failure then looks like a broken launcher.

## Details

`launcher.test.mjs` makes projects in the temporary folder of the system. With `TMPDIR` inside the checkout, Node.js finds the `node_modules` of the checkout from there, and 3 of the 20 tests fail. With a temporary folder outside the checkout all 20 pass. This was tried on the commit before the fix of the integration test, and on the fix itself.

## Proposed fix

Have the tests fail with a clear message when their temporary folder lies inside a folder that has `node_modules`, or say in [Workspace and checks](../design/0004-workspace-and-checks.md) that the temporary folder has to lie outside the checkout. The first is better, because nobody has to remember it.
