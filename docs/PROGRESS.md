# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The third milestone, [a session in depth](design/0017-roadmap.md#3-a-session-in-depth), is studied in [S0004](study/S0004-a-session-in-depth.md), which splits it into sixteen changes. Two are merged: the ledger for the calls of a session, and the change in which a branch names its original. The series over time, calls or turns is next, and most of the other changes wait for the answers named below.
- What the end of the second milestone found is being mended. Next are the focus and the layout of the page for the settings, the tests that were missing and the sentences of the design documents that the milestone made untrue: [B0007](backlog/B0007-a-focused-choice-of-the-look-can-stop-behind-a-bar.md), [B0008](backlog/B0008-four-design-documents-say-what-the-second-milestone-made-untrue.md), [B0009](backlog/B0009-the-page-for-the-settings-scrolls-sideways-with-a-very-large-text.md), [B0011](backlog/B0011-leftovers-of-the-second-milestone-that-nothing-uses.md) and [G0068](backlog/G0068-a-link-of-the-header-and-two-forms-of-pages-have-no-test.md).

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- The Commander removed the linked command with `npm uninstall --global claude-lens`. `README.md` does not name that command yet ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)), which needs no further answer.
- The Commander made a throwaway session with a rewind, a branch and an agent that started an agent, and its transcripts were read. A second one would settle what the first could not show: three prompts, a rewind to the second, a rewind of the last one, a branch in which a prompt is sent before it is left, a branch of that branch, then leaving and resuming, and at the end a rewind of the last turn, the command `/model` and a new prompt, for the defect [B0004](backlog/B0004-a-rewind-that-a-command-follows-is-missed.md). What rests on it stands in [Transcripts](design/0007-transcripts.md#a-rewind), in [Copies of a transcript](design/0021-copies-of-a-transcript.md#known-limits) and in [Turns of a conversation](design/0022-turns-of-a-conversation.md#in-a-main-conversation).
- Question [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) asks what happens to history that was saved before copies and rewinds were mended. Both changes of the series are merged, so the question is the Commander's to answer now.
- Question [Q0026](questions/Q0026-one-more-copy-after-a-killed-migration.md) asks whether the tool keeps one more copy of the database after a start that was killed during its migration. It keeps the newest two today, as the Commander decided, and the document says what a person does to be safe. The Quartermaster suggests leaving it so.
- Question [Q0027](questions/Q0027-initial-prompt-after-a-rewind-to-the-first-prompt.md) asks which prompt a session shows as its initial prompt after a rewind to the first prompt. The Quartermaster suggests the prompt that the conversation begins with now. The study of the third milestone is written and plans with that answer, and its first change of the reader needs it, so the Quartermaster settles it when that change is the next work left.
- The third milestone needs seven answers of the Commander, which one line such as "1A, 2A, 3A, 4A, 5A, 6A, 7B" can give: which charts the page of a session draws ([Q0030](questions/Q0030-which-charts-the-page-of-a-session-draws.md)), whether the kinds of token count in BITE or in tokens ([Q0031](questions/Q0031-whether-the-kinds-of-token-count-in-bite-or-in-tokens.md)), how a person zooms ([Q0032](questions/Q0032-how-a-person-zooms-in-a-chart.md)), how the page is laid out ([Q0033](questions/Q0033-how-the-page-of-a-session-is-laid-out.md)), how much of the initial prompt the server hands out ([Q0034](questions/Q0034-how-much-of-the-initial-prompt-the-server-hands-out.md)), whether the Commander makes a throwaway session that meets an API error ([Q0035](questions/Q0035-a-throwaway-session-that-meets-an-api-error.md)), and whether the list shows the start of the prompt of an untitled session ([Q0036](questions/Q0036-the-start-of-the-initial-prompt-in-the-list.md)). The Quartermaster suggests option A for each but the last, and B there. Changes 6, 7, 9 and 11 to 13 of the study each wait on one of them, and change 1 waits on Q0027.
- Three more questions of the third milestone wait for the Commander first, each with option A suggested, and the Quartermaster settles one when the change that needs it is the next work left: how the page shows what a compaction saved while the request of the compaction is not known ([Q0037](questions/Q0037-what-a-compaction-saved-when-its-own-request-is-not-known.md)), whether an old session gets the line of the auto-compact window ([Q0038](questions/Q0038-the-line-of-the-auto-compact-window-for-an-old-session.md)), and whether the background requests count in the cost of a session ([Q0039](questions/Q0039-whether-the-background-requests-count-in-the-cost-of-a-session.md)).
- Question [Q0028](questions/Q0028-bars-in-a-very-low-window.md) asks whether the header and the footer stay in view also in a window so low that they leave no room for the page. The Quartermaster suggests that both scroll with the page there.
- Question [Q0029](questions/Q0029-a-search-a-filter-or-an-order-for-the-list-of-sessions.md) asks whether the list of sessions gets a search, a filter or a choice of order, and when. The Quartermaster suggests a filter by project and a search in the titles, as a change of its own after the third milestone.
- The branch of the drafts is still there, though [D0131](decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged) has it deleted after the pick. It alone holds the picture that looks ahead to the third milestone. The Quartermaster suggests keeping it until the study of the third milestone is written, and deletes it on the Commander's word.
- The oldest Firefox that the app supports is now 125, where it was 120, because of the menu of the look ([D0148](decisions/2026-12-26.md#d0148-how-the-frame-of-the-web-app-is-built)). The oldest browsers are the Commander's to choose.
- The Commander has tried `claude-lens start`, `claude-lens open` and `claude-lens stop`, and all three work. Nobody has said yet whether a server that was started with `claude-lens start --detached` goes on after its terminal is closed, as [Command line](design/0014-command-line.md#in-the-background) describes. The Commander is asked to try that once.
- Dependabot has opened two pull requests that each jump a major version: TypeScript from 6 to 7, and `@types/node` from 24 to 26. They are merged only on the Commander's word.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The series over time, calls or turns, change 3 of [S0004](study/S0004-a-session-in-depth.md), is ready to start, now that the ledger for the calls of a session is merged. [D0153](decisions/2026-12-26.md#d0153-on-the-axis-of-turns-a-call-stands-in-the-turn-that-had-begun-last-before-it) settles where a call stands on the axis of turns: in the highest-ranked turn that had begun before it was answered. The decision is the Commander's to change.
- The other defects and gaps of the [backlog](BACKLOG.md), highest priority first. An item that waits on an answer of the Commander is not among them: the gap [G0067](backlog/G0067-the-list-of-sessions-has-no-search-filter-or-sort.md) waits on question Q0029.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

Nothing is blocked now.
