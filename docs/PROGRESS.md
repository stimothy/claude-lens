# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The second milestone is built: every page has the picked look, and the page for the settings exists ([D0151](decisions/2026-12-26.md#d0151-how-the-page-for-the-settings-is-built)). The review of all its changes together and the trial by a first-time user are running, and what they find goes to the backlog.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- The Commander removed the linked command with `npm uninstall --global claude-lens`. `README.md` does not name that command yet ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)), which needs no further answer.
- The Commander made a throwaway session with a rewind, a branch and an agent that started an agent, and its transcripts were read. A second one would settle what the first could not show: three prompts, a rewind to the second, a rewind of the last one, a branch in which a prompt is sent before it is left, a branch of that branch, then leaving and resuming, and at the end a rewind of the last turn, the command `/model` and a new prompt, for the defect [B0004](backlog/B0004-a-rewind-that-a-command-follows-is-missed.md). What rests on it stands in [Transcripts](design/0007-transcripts.md#a-rewind), in [Copies of a transcript](design/0021-copies-of-a-transcript.md#known-limits) and in [Turns of a conversation](design/0022-turns-of-a-conversation.md#in-a-main-conversation).
- Question [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) asks what happens to history that was saved before copies and rewinds were mended. Both changes of the series are merged, so the question is the Commander's to answer now.
- Question [Q0026](questions/Q0026-one-more-copy-after-a-killed-migration.md) asks whether the tool keeps one more copy of the database after a start that was killed during its migration. It keeps the newest two today, as the Commander decided, and the document says what a person does to be safe. The Quartermaster suggests leaving it so.
- Question [Q0027](questions/Q0027-initial-prompt-after-a-rewind-to-the-first-prompt.md) asks which prompt a session shows as its initial prompt after a rewind to the first prompt. The Quartermaster suggests the prompt that the conversation begins with now, and settles it when the study of the third milestone is written if it is unanswered by then.
- Question [Q0028](questions/Q0028-bars-in-a-very-low-window.md) asks whether the header and the footer stay in view also in a window so low that they leave no room for the page. The Quartermaster suggests that both scroll with the page there.
- The branch of the drafts is still there, though [D0131](decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged) has it deleted after the pick. It alone holds the picture that looks ahead to the third milestone. The Quartermaster suggests keeping it until the study of the third milestone is written, and deletes it on the Commander's word.
- The oldest Firefox that the app supports is now 125, where it was 120, because of the menu of the look ([D0148](decisions/2026-12-26.md#d0148-how-the-frame-of-the-web-app-is-built)). The oldest browsers are the Commander's to choose.
- The Commander has tried `claude-lens start`, `claude-lens open` and `claude-lens stop`, and all three work. Nobody has said yet whether a server that was started with `claude-lens start --detached` goes on after its terminal is closed, as [Command line](design/0014-command-line.md#in-the-background) describes. The Commander is asked to try that once.
- Dependabot has opened two pull requests that each jump a major version: TypeScript from 6 to 7, and `@types/node` from 24 to 26. They are merged only on the Commander's word.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The study of the third milestone, [a session in depth](design/0017-roadmap.md#3-a-session-in-depth).
- The defects and gaps of the [backlog](BACKLOG.md), highest priority first.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

Nothing is blocked now.
