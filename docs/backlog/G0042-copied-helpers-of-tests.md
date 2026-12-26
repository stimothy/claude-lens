---
id: "G0042"
area: Checks
summary: "Three groups of tests hold the same helper functions as copies, so a change of one has to be made in each."
priority: C4
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# Helpers of the tests are copied

## Impact

Only whoever works on these tests is affected. A copy that is forgotten keeps the old behavior, such as a clean-up that was improved elsewhere.

## Details

The functions have the same body in every file. Only the names of the folders differ in the first row.

| Function | Tests that hold it |
| --- | --- |
| `temporaryFolder` | `background/start-in-background`, `running-server/server-finder` and `browser/system-browser` in `packages/cli/src/` |
| `connectUntilTheTestEnds` | `open-database`, `migrate` and `write-transaction` in `packages/server/src/database/` |
| `tablesOf` | `open-database` and `migrate` there |
| `homeFolderWithSettings` | `run-server` and `configuration/read-configuration` in `packages/server/src/` |

All of them are integration tests. Two of the three folders in the command line have a space in their name, and the third has none.

## Proposed fix

Add one shared helper for each group, in a file `<name>.test-helper.ts`. The one of the command line always puts a space into the name of the folder, so that no test loses this case. `connectUntilTheTestEnds` and `tablesOf` go into the topic `database`. `homeFolderWithSettings` goes beside `packages/server/src/configuration/temporary-folder.test-helper.ts`.
