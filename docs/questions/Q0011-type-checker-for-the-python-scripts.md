---
id: "Q0011"
area: Dependencies
question: "Does a type checker check the Python scripts?"
rank: R1
priority: P4
raisedBy: Forgemaster
createdAt: 2026-12-24T18:37:23Z
---

# A type checker for the Python scripts

## Context

The conventions ask for written types, and for TypeScript the compiler checks them. For the Python scripts no approved tool does: `ruff` holds only that every parameter and return value has a written type, not that the type is right.

## Details

A type checker is a new package, which is the Commander's alone to approve. Nothing waits for the answer.

## Options

- **A. None for now.** The Quartermaster suggests this option while there is one small script whose tests run 97% of its lines.
- **B. `mypy`.** The usual checker, a package for `scripts/.venv` with a few packages of its own, and a check to run.
- **C. `pyright`.** Stricter by default and faster, but it brings Node.js code of its own into the tools.
