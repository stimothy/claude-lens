---
id: "G0033"
area: Checks
summary: "The component tests once could not reach their browser within 60 seconds on a quiet computer, and nobody found the cause."
priority: C2
foundBy: Forgemaster
createdAt: 2026-12-25T19:45:00Z
---

# The component tests once could not reach their browser

## Impact

`Component tests` and `Coverage` are required checks. When the browser of the component tests does not answer, none of the 76 stories runs and the coverage is never added up, so one such start fails two required checks of a pull request that has no fault. It was seen once, on a computer of the project and not on the hosted runner.

## Details

- **What failed:** `npm test` in a fresh clone of the commit `4f2be57` of the branch `test/whole-flow`, on macOS. The 2,296 unit tests and the 535 integration tests passed. The component tests then ended after about 62 seconds with "Failed to connect to the browser session ... within the timeout", the limit of 60 seconds of Vitest for its browser.
- **What ran before it:** `build`, `test:build`, `typecheck`, `lint` and `format`, one after the other, in the same clone. The load of the computer was between 3 and 5.
- **It did not come back.** `npm test` as a whole then passed in five fresh clones of the head of that branch and in two of its base, with the browser connected after about 3 seconds each time. In these seven runs the other checks did not run right before it.
- **What the change of that branch has to do with it:** nothing that anyone could show. It touches nothing that the component tests load. Its new unit tests start and end programs right before the component tests, but they leave no program, no listener and no folder behind, and the same order passed five times.
- **A second sign:** about a minute after the failure, the tests of the whole flow, which start the same browser with another runner, passed but needed about 31 seconds more than their tests took.
- **Not known:** whether the start of the browser, its first page or the connection to it hung. The failed run had no debug output.

## Proposed fix

Find the cause when it shows again, and fix it in a change of its own. A run with `DEBUG=vitest:browser:*,pw:browser` tells which of the three steps hangs. A later pass does not close this gap.
