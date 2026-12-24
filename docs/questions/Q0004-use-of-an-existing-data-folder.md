---
id: "Q0004"
area: Security
question: "May the tool keep its files in the folder `.claude-lens` of the home folder when a folder of that name already exists?"
rank: R1
priority: P3
raisedBy: Proofmaster
createdAt: 2026-12-24T09:26:06Z
---

# Use of an existing data folder

## Context

D0048 has the server keep its files in the folder `.claude-lens` of the user's home folder and set that folder's mode to 700 at every start. A review of the change that added the folder noticed that a folder of this name already exists on the machine the project is built on, with content that this tool did not make. Nothing starts the server yet. The change that adds the HTTP server is the first that does, so the question needs an answer before that change starts.

## Details

The server would create its own files beside whatever the folder holds, and would take the access of other users away from the whole folder. It reads and changes no file but its own. What only the Commander knows is what the existing folder belongs to, and whether another program still uses it and needs other users or groups to reach it. The answer touches security and a folder outside the project, so it is the Commander's alone.

## Options

- **A. Share the folder.** The tool uses `.claude-lens` as decided. This fits if the existing content is left over from an earlier try of this tool, or belongs to something that does not mind mode 700. The Quartermaster suggests this option if the Commander knows the content to be harmless.
- **B. Take another name.** The tool keeps its files in a folder of its own, such as `.claude-lens-history`. Nothing else is touched, at the cost of a name that is less obvious.
- **C. Clear the folder first.** The Commander moves or removes the existing folder, and the tool uses the name as decided.
