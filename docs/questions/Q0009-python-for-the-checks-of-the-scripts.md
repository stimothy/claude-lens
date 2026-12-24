---
id: "Q0009"
area: Dependencies
question: "Which Python do the checks of the Python scripts use, and how does it get onto a machine?"
rank: R1
priority: P2
raisedBy: Forgemaster
createdAt: 2026-12-24T18:37:23Z
---

# Python for the checks of the scripts

## Context

[D0031](../decisions/2026-12-24.md#d0031-ruff-and-coverage-check-the-python-scripts) has the Python scripts checked with `ruff` and `coverage`, and leaves to the Commander which Python is used and how it gets onto a machine. The script that updates the model prices is built, so the question is due.

## Details

The script itself runs on Python 3.9 or later, which the `python3` of macOS is. The pinned `coverage` needs 3.11 or later. The change that adds the script is built in the first way below, and one constant of it decides which Python is used. Its pull request stays a draft until the Commander has answered. Whether the hosted runner has a Python that is new enough shows when that pull request first runs.

## Options

- **A. Whatever is there.** The checks use the first `python3` of version 3.11 or later that is already on the machine, and the project installs none. The Quartermaster suggests this option: it downloads nothing new, and the two tools are pinned with hashes. A machine without such a Python cannot run the checks of the scripts and says so.
- **B. One fixed version.** The workflow installs a fixed Python with a pinned action, and a person installs the same locally. Every run then uses the same version, at the cost of one more action and an install by hand.
- **C. Only in CI.** The checks of the scripts run only on the hosted runner. Nothing is needed locally, but a failure shows only after a push.
