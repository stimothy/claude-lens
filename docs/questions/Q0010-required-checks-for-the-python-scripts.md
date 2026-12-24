---
id: "Q0010"
area: Checks
question: "Are the lint and the format check of the Python scripts required checks of their own?"
rank: R1
priority: P2
raisedBy: Forgemaster
createdAt: 2026-12-24T18:37:23Z
---

# Required checks for the Python scripts

## Context

[D0017](../decisions/2026-12-24.md#d0017-every-kind-of-check-is-a-required-check-of-its-own) has every kind of check be a required check of its own, and lists the checks that the Quartermaster may add to the ruleset. A check of the Python scripts is not on that list, and which checks are required is the Commander's alone to decide.

## Details

The change that adds the price script is built in the first way below. The Python tests run under `coverage`, with a mark of 80% of the lines of their own, inside `npm run test:scripts` and so inside the required check `Script tests`, which therefore now sets up Node.js and downloads the two pinned tools. `ruff` checks the lint in a new job, `Script lint`, and the format in another, `Script format`. Neither is required. Its pull request stays a draft until the Commander has answered.

## Options

- **A. `Script lint` and `Script format` become required.** The Quartermaster suggests this option, because it follows D0017, which lists `Lint` and `Format` as two checks: the scripts then have their tests, their lint and their format in three required checks. The Quartermaster adds the two to the ruleset once their jobs are on `master` and have run. Each job installs the two tools once more.
- **B. One required check for both.** `Script lint` holds the lint and the format, as one tool checks both. This is an exception to D0017 and saves one install on the runner.
- **C. Everything inside `Script tests`.** No new check. Lint, format and tests of the scripts then share one check, against the principle of D0017.
- **D. The new checks stay not required.** They still have to pass before a merge, by the merge gate, but the ruleset does not hold them.
