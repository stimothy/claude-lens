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
| [Q0003](questions/Q0003-cost-of-a-tool-call.md) | Product | What does a tool call cost when one API call holds several tool calls? | R3 | P4 | Scout | 2026-12-24T06:25:00Z |
| [Q0012](questions/Q0012-look-of-the-list-of-sessions.md) | Product | How does the list of sessions look and behave? | R1 | P3 | Forgemaster | 2026-12-24T21:28:39Z |
| [Q0013](questions/Q0013-look-of-the-page-of-a-session.md) | Product | How does the page of a session look and behave? | R1 | P3 | Forgemaster | 2026-12-25T06:22:15Z |
| [Q0017](questions/Q0017-which-draft-and-which-logo.md) | Product | Which of the drafts of the look does the tool get, and which logo? | R1 | P3 | Scout | 2026-12-26T06:50:38Z |
| [Q0018](questions/Q0018-where-a-choice-on-the-settings-page-is-kept.md) | Product | Where is a choice that is made on the page for the settings kept: in the browser, in the settings file of the tool, or in both? | R3 | P3 | Scout | 2026-12-26T06:50:38Z |
| [Q0022](questions/Q0022-what-a-branched-session-shows.md) | Database | Does a branched session show only the calls made in it, or the whole conversation with the copied calls marked? | R3 | P3 | Forgemaster | 2026-12-26T08:38:48Z |
| [Q0023](questions/Q0023-how-turns-are-numbered-after-a-rewind.md) | Database | After a rewind, does the history go on counting the turns, or is a turn known by its prompt and no longer by a number? | R3 | P3 | Forgemaster | 2026-12-26T08:38:48Z |
| [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) | Database | What happens to history that was saved before copies and rewinds were mended: is it started afresh once, moved by a rule, or left as it is? | R2 | P4 | Forgemaster | 2026-12-26T08:38:48Z |
