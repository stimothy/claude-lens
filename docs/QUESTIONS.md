# Questions

This file is the log of open questions that must be answered for current or upcoming work, for humans and AI agents alike.
Each question's specification and details live in its own file in [questions/](questions/).
Only open questions are listed here. When a question is answered or withdrawn, its row and file are removed.
The ID cell of each row links to that question's file.
How questions are written and indexed is defined in [.claude/rules/documentation.md](../.claude/rules/documentation.md).

## Ranks

A question's rank says who settles it, and the ranks are explained in [the chain of command](../.claude/war-table/README.md#the-chain-of-command).

## Priorities

A question's priority says how urgently it needs an answer, and the priorities are explained in [the question priorities](../.claude/war-table/README.md#question-priorities).

## Open questions

| ID | Area | Question | Rank | Priority | Raised By | Created At |
| --- | --- | --- | --- | --- | --- | --- |
| [Q0002](questions/Q0002-saving-of-a-compaction.md) | Product | How does the tool work out what a compaction saved? | R3 | P3 | Scout | 2026-12-24T06:25:00Z |
| [Q0003](questions/Q0003-cost-of-a-tool-call.md) | Product | What does a tool call cost when one API call holds several tool calls? | R3 | P4 | Scout | 2026-12-24T06:25:00Z |
| [Q0004](questions/Q0004-use-of-an-existing-data-folder.md) | Security | May the tool keep its files in the folder `.claude-lens` of the home folder when a folder of that name already exists? | R1 | P3 | Proofmaster | 2026-12-24T09:26:06Z |
| [Q0005](questions/Q0005-description-of-an-agent.md) | Product | Does the history keep the short description that Claude writes for each agent it starts? | R1 | P3 | Forgemaster | 2026-12-24T10:59:26Z |
| [Q0006](questions/Q0006-overwriting-deleted-content.md) | Security | Does the database overwrite what it deletes, so that a removed text does not stay in unused parts of its file? | R1 | P3 | Forgemaster | 2026-12-24T10:59:26Z |
| [Q0007](questions/Q0007-interface-of-storybook.md) | Security | May Storybook's own interface be used on this project, although it fetches news from its makers and writes to the home folder? | R1 | P3 | Forgemaster | 2026-12-24T13:20:25Z |
