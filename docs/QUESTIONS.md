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
| [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) | Database | What happens to history that was saved before copies and rewinds were mended: is it started afresh once, moved by a rule, or left as it is? | R2 | P4 | Forgemaster | 2026-12-26T08:38:48Z |
| [Q0026](questions/Q0026-one-more-copy-after-a-killed-migration.md) | Security | Should the tool keep one more copy of the database after a start that was killed during its migration, so that the next update cannot remove the copy from before it? | R1 | P4 | Assayer | 2026-12-26T12:49:00Z |
| [Q0027](questions/Q0027-initial-prompt-after-a-rewind-to-the-first-prompt.md) | Product | Which prompt does a session show as its initial prompt after the user has rewound the conversation to its first prompt and sent another one? | R4 | P3 | Recruit | 2026-12-26T13:17:58Z |
| [Q0028](questions/Q0028-bars-in-a-very-low-window.md) | Product | Do the header and the footer stay in view also in a window so low that they leave no room for the page? | R1 | P4 | Forgemaster | 2026-12-26T14:07:15Z |
| [Q0029](questions/Q0029-a-search-a-filter-or-an-order-for-the-list-of-sessions.md) | Product | Does the list of sessions get a search, a filter or a choice of order, and when? | R1 | P4 | Recruit | 2026-12-26T18:48:01Z |
