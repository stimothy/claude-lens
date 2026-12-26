---
id: "Q0016"
area: Security
question: "What may claude-lens read of the settings files of Claude Code, which can hold secrets?"
rank: R1
priority: P2
raisedBy: Scout
createdAt: 2026-12-26T06:50:38Z
---

# What is read of the settings of Claude Code

## Context

The request asks that the tool can "look at and map things such as auto compact configurations where possible". The page for the settings of the second milestone is to show the auto-compact window that applies, as the [study](../study/S0002-look-themes-and-settings.md#the-page-for-the-settings) plans. Claude Code keeps it in its settings files. No part of the tool reads these files today, and they can hold secrets, such as keys in their list of environment variables. What the tool reads and shows is a decision on security, which is the Commander's alone.

## Details

The change that adds the route `GET /api/settings` waits for the answer. Whatever is read, the reader takes only the fields on auto-compact by name and drops everything else before it hands anything on. The answer of the route holds numbers, yes or no, and a word for the source. It holds no path, no other text of the file, and no message of an error that could quote the file. Any program on this computer can read the answers of the server, as it can read all of them.

## Options

- **A. The fields on auto-compact in the user's own settings file,** and nothing else of it. The page then says what the user has set, and that a project, an administrator, a flag or a variable can override it.
- **B. Also the settings files of each project and of an administrator.** This is right in more cases. The tool would then open files in every project folder that the history names, outside the folder of Claude Code.
- **C. Nothing.** The page shows only the context window of each model, and the wish about auto-compact stays unmet.

The Quartermaster recommends A.
