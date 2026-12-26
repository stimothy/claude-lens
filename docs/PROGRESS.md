# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The second milestone, with the look, the themes and the page for the settings, has its [study](study/S0002-look-themes-and-settings.md), in ten changes. The Commander has answered what the drafts are and what they may use ([D0120](decisions/2026-12-26.md#d0120-the-look-is-drawn-in-three-drafts-called-quiet-instrument-and-bold), [D0121](decisions/2026-12-26.md#d0121-each-draft-of-the-look-has-a-font-of-its-own-and-the-pick-decides-which-one-stays), [D0122](decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react), [D0131](decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged)) and what is read of the settings of Claude Code ([D0123](decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code), [D0132](decisions/2026-12-26.md#d0132-the-catalog-of-models-holds-the-auto-compact-window-that-claude-code-uses-by-default)). The browser keeps a choice of the look ([D0139](decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)). The Commander has picked the draft Instrument with its logo ([D0141](decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)). Its colors, its font and its sizes are in the theme ([D0144](decisions/2026-12-26.md#d0144-how-the-picked-look-enters-the-theme)), and the seventh change, the frame with the logo and the notices, is being built. The changes for the list, the page of a session and the page for the settings follow it.
- The series on copies and rewinds is merged in both changes, the second as [D0145](decisions/2026-12-26.md#d0145-how-the-count-of-turns-after-a-rewind-is-built) records it. Its final review of both changes together and the trial of a first-time user are running.
- The backup before a migration ([G0003](backlog/G0003-no-backup-before-a-migration.md)) is being built, as [D0143](decisions/2026-12-26.md#d0143-the-server-copies-the-database-before-a-migration-and-does-not-migrate-without-a-checked-copy) designs it and with the two copies that [D0142](decisions/2026-12-26.md#d0142-the-tool-keeps-the-newest-two-copies-of-the-database-from-before-a-migration) keeps.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- The Commander removed the linked command with `npm uninstall --global claude-lens`. `README.md` does not name that command yet ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)), which needs no further answer.
- The Commander made a throwaway session with a rewind, a branch and an agent that started an agent, and its transcripts were read. A second one would settle what the first could not show: three prompts, a rewind to the second, a rewind of the last one, a branch in which a prompt is sent before it is left, a branch of that branch, then leaving and resuming. The study says what rests on it.
- Question [Q0024](questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md) asks what happens to history that was saved before copies and rewinds were mended. Both changes of the series are merged, so the question is the Commander's to answer now.
- The Commander has tried `claude-lens start`, `claude-lens open` and `claude-lens stop`, and all three work. Nobody has said yet whether a server that was started with `claude-lens start --detached` goes on after its terminal is closed, as [Command line](design/0014-command-line.md#in-the-background) describes. The Commander is asked to try that once.
- Dependabot has opened two pull requests that each jump a major version: TypeScript from 6 to 7, and `@types/node` from 24 to 26. They are merged only on the Commander's word.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The changes 8 to 10 of the second milestone, in the order of its [study](study/S0002-look-themes-and-settings.md#changes): the list of sessions, the page of a session with its two charts, and the page for the settings.
- The defects and gaps of the [backlog](BACKLOG.md), highest priority first.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

- No change adds a migration before gap [G0003](backlog/G0003-no-backup-before-a-migration.md) is closed, because the database can hold history now and nothing copies it before a migration. No change that is planned next needs one.
