# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The second milestone, with the look, the themes and the page for the settings, has its [study](study/S0002-look-themes-and-settings.md), in ten changes. The Commander has answered what the drafts are and what they may use ([D0120](decisions/2026-12-26.md#d0120-the-look-is-drawn-in-three-drafts-called-quiet-instrument-and-bold), [D0121](decisions/2026-12-26.md#d0121-each-draft-of-the-look-has-a-font-of-its-own-and-the-pick-decides-which-one-stays), [D0122](decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react), [D0131](decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged)) and what is read of the settings of Claude Code ([D0123](decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code), [D0132](decisions/2026-12-26.md#d0132-the-catalog-of-models-holds-the-auto-compact-window-that-claude-code-uses-by-default)). The browser keeps a choice of the look ([D0139](decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)).
- The first of the two changes that mend copies and rewinds in the history is being built: copies of a transcript ([G0010](backlog/G0010-copies-of-a-transcript.md)), as the [study](study/S0003-copies-and-rewinds-in-the-history.md#changes) splits the work and [D0136](decisions/2026-12-26.md#d0136-a-branched-session-shows-only-its-own-calls-and-a-copied-row-belongs-to-the-session-it-was-copied-from) settles it.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0012](questions/Q0012-look-of-the-list-of-sessions.md) asks how the list of sessions looks, in the nine points that are left after [D0124](decisions/2026-12-26.md#d0124-the-behavior-of-the-list-and-of-the-page-of-a-session-stays-as-it-is-built). The pick of a draft answers them, and the change that builds the final list waits for it.
- Question [Q0013](questions/Q0013-look-of-the-page-of-a-session.md) asks how the page of a session looks, in the six points that are left. The pick of a draft answers them, and the change that builds the final page waits for it.
- Question [Q0017](questions/Q0017-which-draft-and-which-logo.md) asks which draft and which logo the tool gets. The three drafts exist on the branch `drafts/look`, and the Quartermaster recommends Instrument as the base, with larger text, two charts in place of one with two axes, and the logo of Bold. The five changes that build the look wait for the pick.
- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- The Commander removed the linked command with `npm uninstall --global claude-lens`. `README.md` does not name that command yet ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)), which needs no further answer.
- The Commander made a throwaway session with a rewind, a branch and an agent that started an agent, and its transcripts were read. A second one would settle what the first could not show: three prompts, a rewind to the second, a rewind of the last one, a branch in which a prompt is sent before it is left, a branch of that branch, then leaving and resuming. The [study](study/S0003-copies-and-rewinds-in-the-history.md#risks-and-out-of-scope) says what rests on it.
- Question [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) asks what happens to history that was saved before copies and rewinds were mended. It comes up once both changes of the study are merged.
- The Commander has tried `claude-lens start`, `claude-lens open` and `claude-lens stop`, and all three work. Nobody has said yet whether a server that was started with `claude-lens start --detached` goes on after its terminal is closed, as [Command line](design/0014-command-line.md#in-the-background) describes. The Commander is asked to try that once.
- Dependabot has opened two pull requests that each jump a major version: TypeScript from 6 to 7, and `@types/node` from 24 to 26. They are merged only on the Commander's word.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The fifth change of the second milestone, the three drafts of the look, is drawn on the branch `drafts/look`, which is never merged, and waits for the Commander's pick ([Q0017](questions/Q0017-which-draft-and-which-logo.md)). Each draft holds the color of links in the group of success, warning and error from the start ([G0053](backlog/G0053-color-of-links-is-in-no-group-of-the-check-of-told-apart-colors.md)), and its header and footer stay in view ([D0134](decisions/2026-12-26.md#d0134-the-header-and-the-footer-stay-in-view-while-a-page-scrolls)).
- The second change of the [study](study/S0003-copies-and-rewinds-in-the-history.md#changes), which mends how turns are numbered after a rewind ([G0005](backlog/G0005-turn-index-after-a-rewind.md)), as [D0137](decisions/2026-12-26.md#d0137-after-a-rewind-the-history-goes-on-counting-the-turns) settles it. After it comes the backup before a migration ([G0003](backlog/G0003-no-backup-before-a-migration.md)).

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

- No change adds a migration before gap [G0003](backlog/G0003-no-backup-before-a-migration.md) is closed, because the database can hold history now and nothing copies it before a migration. No change that is planned next needs one.
