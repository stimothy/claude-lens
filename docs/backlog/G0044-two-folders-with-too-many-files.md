---
id: "G0044"
area: Architecture
summary: "The folder of the topic sessions of the server holds 24 files beside its subfolders and the root of the repository 48 JavaScript files, far more than the 10 at which the conventions ask for a look."
priority: C4
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# Two folders hold far too many files

## Impact

A person or an agent finds it harder to see which files belong together, and where a new one goes. Nothing behaves wrongly.

## Details

The conventions ask at about 10 files whether a folder has clear subtopics, and to split it if it does. The number is no limit. Both folders have such subtopics:

- **`packages/server/src/sessions/`** holds 24 files beside its folders `calls/`, `conversation/`, `figures/`, `overview/` and `session/`. Most of them are about saving a section of a transcript.
- **The root** holds 48 files ending in `.mjs`. Two groups stand out: the rules of the linter with their tests, and the programs that check the build with theirs.

[Workspace and checks](../design/0004-workspace-and-checks.md#the-tests) says that these tests stand at the root, but not why.

## Proposed fix

Give the saving a subfolder in `sessions/`, and the rules of the linter and the checks of the build a folder each. Do each when its group is changed the next time and not for its own sake, because the configuration, the scripts of `package.json` and the documents name many of these files. A file that a tool looks for at the root, such as `eslint.config.mjs`, stays there.
