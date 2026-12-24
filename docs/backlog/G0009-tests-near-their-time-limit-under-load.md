---
id: "G0009"
area: Checks
summary: "Three older tests do slow work inside the time limit of a test and come near it or pass it when the machine is very busy, as two tests of the web app did before they were fixed."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-24T13:53:49Z
---

# Tests near their time limit on a very busy machine

## Impact

A test that does slow work inside its time limit fails when the machine is busy enough, although nothing is wrong. The project counts a flaky test as a failure. With 24 busy processes beside a run on 12 processors, no test took longer than 1.3 seconds of its 5. With 200, a test of the follower ran out of time, and two more came close. Such a load was made on purpose and has not been met in ordinary work or on the hosted runner.

## Details

The change that built the frame of the web app met a test that ran past its limit while other agents worked on the same machine. It moved the slow work of its own five test files, a compiler, a build and a linter, to the top level of each file, where Vitest holds it to no limit, and [Workspace and checks](../design/0004-workspace-and-checks.md) now states that as a rule. No check enforces the rule. A trial with 200 busy processes then showed these tests of earlier changes, measured on the commit before this gap was logged:

- `transcript-follower.test.ts`, "a line that is too long is passed over and reported once, also when it ends after a restart": 5.04 seconds of 5.
- `eslint.boundaries.test.mjs`: 4.4 seconds.
- `read-row.test.ts`: 4.2 seconds.

## Proposed fix

In a change of its own, find what is slow in each of the three, such as a very long made-up line or a linter that is loaded inside a test, and make it small or move it out of the limit, without raising a limit and without loosening what the test holds. Then look for a way to have a check refuse slow work inside a test.
