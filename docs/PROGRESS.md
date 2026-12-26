# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The second milestone, with the look, the themes and the page for the settings, has its [study](study/S0002-look-themes-and-settings.md), in ten changes. The Commander has answered what the drafts are and what they may use ([D0120](decisions/2026-12-26.md#d0120-the-look-is-drawn-in-three-drafts-called-quiet-instrument-and-bold), [D0121](decisions/2026-12-26.md#d0121-each-draft-of-the-look-has-a-font-of-its-own-and-the-pick-decides-which-one-stays), [D0122](decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react), [D0131](decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged)) and what is read of the settings of Claude Code ([D0123](decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code), [D0132](decisions/2026-12-26.md#d0132-the-catalog-of-models-holds-the-auto-compact-window-that-claude-code-uses-by-default)). The browser keeps a choice of the look ([D0139](decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)). The Commander has picked the draft Instrument with its logo ([D0141](decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)). Its colors, its font and its sizes are in the theme ([D0144](decisions/2026-12-26.md#d0144-how-the-picked-look-enters-the-theme)), and the frame with the logo and the notices is built ([D0148](decisions/2026-12-26.md#d0148-how-the-frame-of-the-web-app-is-built)). The list of sessions with the page that says what the figures mean is built too ([D0149](decisions/2026-12-26.md#d0149-how-the-list-of-sessions-and-the-page-of-meanings-are-built)). The ninth change, the page of a session, is in review, and the page for the settings follows it.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- The Commander removed the linked command with `npm uninstall --global claude-lens`. `README.md` does not name that command yet ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)), which needs no further answer.
- The Commander made a throwaway session with a rewind, a branch and an agent that started an agent, and its transcripts were read. A second one would settle what the first could not show: three prompts, a rewind to the second, a rewind of the last one, a branch in which a prompt is sent before it is left, a branch of that branch, then leaving and resuming, and at the end a rewind of the last turn, the command `/model` and a new prompt, for the defect [B0004](backlog/B0004-a-rewind-that-a-command-follows-is-missed.md). What rests on it stands in [Transcripts](design/0007-transcripts.md#a-rewind), in [Copies of a transcript](design/0021-copies-of-a-transcript.md#known-limits) and in [Turns of a conversation](design/0022-turns-of-a-conversation.md#in-a-main-conversation).
- Question [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) asks what happens to history that was saved before copies and rewinds were mended. Both changes of the series are merged, so the question is the Commander's to answer now.
- Question [Q0026](questions/Q0026-one-more-copy-after-a-killed-migration.md) asks whether the tool keeps one more copy of the database after a start that was killed during its migration. It keeps the newest two today, as the Commander decided, and the document says what a person does to be safe. The Quartermaster suggests leaving it so.
- Question [Q0027](questions/Q0027-initial-prompt-after-a-rewind-to-the-first-prompt.md) asks which prompt a session shows as its initial prompt after a rewind to the first prompt. The Quartermaster suggests the prompt that the conversation begins with now, and settles it when the study of the third milestone is written if it is unanswered by then.
- Question [Q0028](questions/Q0028-bars-in-a-very-low-window.md) asks whether the header and the footer stay in view also in a window so low that they leave no room for the page. The Quartermaster suggests that both scroll with the page there.
- The Commander has tried `claude-lens start`, `claude-lens open` and `claude-lens stop`, and all three work. Nobody has said yet whether a server that was started with `claude-lens start --detached` goes on after its terminal is closed, as [Command line](design/0014-command-line.md#in-the-background) describes. The Commander is asked to try that once.
- Dependabot has opened two pull requests that each jump a major version: TypeScript from 6 to 7, and `@types/node` from 24 to 26. They are merged only on the Commander's word.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The tenth and last change of the second milestone, by its [study](study/S0002-look-themes-and-settings.md#changes): the page for the settings.
- The defects and gaps of the [backlog](BACKLOG.md), highest priority first.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

Nothing is blocked now.
