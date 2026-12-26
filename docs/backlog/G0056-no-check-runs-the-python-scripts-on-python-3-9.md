---
id: "G0056"
area: Checks
summary: "A Python script has to run on Python 3.9, but its tests run on 3.11 or later and the type check takes it as 3.10. A function of the standard library that 3.9 lacks would pass every check."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T08:51:21Z
---

# No check runs the Python scripts on Python 3.9

## Impact

A person whose only Python is the 3.9 of macOS could find that the script that updates the prices stops with an error, after a change that passed every check. The script is run by hand and changes nothing before it has read everything, so the harm is a failed run.

## Details

[Workspace and checks](../design/0004-workspace-and-checks.md) says that a script runs on Python 3.9 or later. The checks use the first Python of 3.11 or later on the machine, as D0126 decides, and `mypy` takes the code as 3.10, as D0135 records. The linter refuses syntax that 3.9 lacks. Nothing refuses a function of the standard library that came later, and `mypy` passes over a branch that only an older version runs. The 90 Python tests were run once by hand on Python 3.9.6 and passed.

## Proposed fix

Run the Python tests a second time with a Python 3.9 where the machine has one, and say so where it has none. Whether a job on GitHub may bring that Python is the Commander's decision, because D0126 has the project install none.
