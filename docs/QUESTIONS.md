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
| [Q0030](questions/Q0030-which-charts-the-page-of-a-session-draws.md) | Product | Which charts does the page of a session draw in the third milestone? | R1 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0031](questions/Q0031-whether-the-kinds-of-token-count-in-bite-or-in-tokens.md) | Product | Does the chart of the kinds of token count them in BITE or in plain tokens? | R1 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0032](questions/Q0032-how-a-person-zooms-in-a-chart.md) | Product | How does a person zoom in a chart of the page of a session: by dragging, with the bare wheel as well, or with the rail and the buttons alone? | R1 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0033](questions/Q0033-how-the-page-of-a-session-is-laid-out.md) | Product | How is the page of a session laid out once it holds three charts, the calls, the compactions, the errors, the initial prompt and the recaps? | R1 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0034](questions/Q0034-how-much-of-the-initial-prompt-the-server-hands-out.md) | Security | How much of the initial prompt of a session does the server hand out to its page: the whole prompt, or only its start? | R1 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0035](questions/Q0035-a-throwaway-session-that-meets-an-api-error.md) | Product | Can the Commander make one throwaway session that meets an API error, so that the form of its rows can be read? | R1 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0036](questions/Q0036-the-start-of-the-initial-prompt-in-the-list.md) | Security | Does the list of sessions show the start of the initial prompt for a session without a title? | R1 | P4 | Scout | 2026-12-26T19:07:10Z |
| [Q0037](questions/Q0037-what-a-compaction-saved-when-its-own-request-is-not-known.md) | Product | How does the page show what a compaction saved, when the request of the compaction itself is in no transcript? | R4 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0038](questions/Q0038-the-line-of-the-auto-compact-window-for-an-old-session.md) | Product | Does the chart of the context draw the line of the auto-compact window for an old session, though the window is known only by today's settings? | R4 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0039](questions/Q0039-whether-the-background-requests-count-in-the-cost-of-a-session.md) | Product | Do the background requests count in the cost at the top of the page of a session and in the list, or do they stand beside it? | R4 | P3 | Scout | 2026-12-26T19:07:10Z |
| [Q0040](questions/Q0040-where-a-call-of-an-agent-stands-on-the-axis-of-turns.md) | Product | On the axis of turns, does a call of an agent stand in the turn that ran when it was answered, or in the turn that started the agent? | R3 | P3 | Scout | 2026-12-26T19:07:10Z |
