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
| [Q0008](questions/Q0008-left-over-copies-of-removed-text.md) | Security | Should the history also remove the rare copies of a removed text that SQLite's `secure_delete` leaves behind in the database file? | R1 | P4 | Forgemaster | 2026-12-24T15:24:23Z |
| [Q0009](questions/Q0009-python-for-the-checks-of-the-scripts.md) | Dependencies | Which Python do the checks of the Python scripts use, and how does it get onto a machine? | R1 | P2 | Forgemaster | 2026-12-24T18:37:23Z |
| [Q0010](questions/Q0010-required-checks-for-the-python-scripts.md) | Checks | Are the lint and the format check of the Python scripts required checks of their own? | R1 | P2 | Forgemaster | 2026-12-24T18:37:23Z |
| [Q0011](questions/Q0011-type-checker-for-the-python-scripts.md) | Dependencies | Does a type checker check the Python scripts? | R1 | P4 | Forgemaster | 2026-12-24T18:37:23Z |
| [Q0012](questions/Q0012-look-of-the-list-of-sessions.md) | Product | How does the list of sessions look and behave? | R1 | P3 | Forgemaster | 2026-12-24T21:28:39Z |
| [Q0013](questions/Q0013-look-of-the-page-of-a-session.md) | Product | How does the page of a session look and behave? | R1 | P3 | Forgemaster | 2026-12-25T06:22:15Z |
| [Q0014](questions/Q0014-trace-of-a-failed-run-of-the-whole-flow.md) | Security | Does a failed run of the tests of the whole flow in CI upload its trace? | R1 | P4 | Forgemaster | 2026-12-25T15:46:20Z |
| [Q0015](questions/Q0015-drafts-of-the-look-and-what-they-may-use.md) | Product | What are the drafts of the look, and may they use a font or icons that the project does not have yet? | R1 | P2 | Scout | 2026-12-26T06:50:38Z |
| [Q0016](questions/Q0016-what-is-read-of-the-settings-of-claude-code.md) | Security | What may claude-lens read of the settings files of Claude Code, which can hold secrets? | R1 | P2 | Scout | 2026-12-26T06:50:38Z |
| [Q0017](questions/Q0017-which-draft-and-which-logo.md) | Product | Which of the drafts of the look does the tool get, and which logo? | R1 | P3 | Scout | 2026-12-26T06:50:38Z |
| [Q0018](questions/Q0018-where-a-choice-on-the-settings-page-is-kept.md) | Product | Where is a choice that is made on the page for the settings kept: in the browser, in the settings file of the tool, or in both? | R3 | P3 | Scout | 2026-12-26T06:50:38Z |
| [Q0019](questions/Q0019-default-auto-compact-window-in-the-catalog.md) | Pricing | Does the catalog of models hold the auto-compact window that Claude Code uses when nothing is set? | R3 | P3 | Scout | 2026-12-26T06:50:38Z |
| [Q0020](questions/Q0020-check-that-colors-can-be-told-apart.md) | Checks | How is it checked that the colors of each set can be told apart by the people the set is for? | R3 | P3 | Scout | 2026-12-26T06:50:38Z |
| [Q0021](questions/Q0021-whether-the-drafts-of-the-look-are-merged.md) | Product | Do the drafts of the look stay on a branch that is deleted after the pick, or are they merged and removed later? | R3 | P2 | Scout | 2026-12-26T06:50:38Z |
