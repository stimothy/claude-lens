# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The second milestone, with the look, the themes and the page for the settings, has its [study](study/S0002-look-themes-and-settings.md), in ten changes. The Commander has answered what the drafts are and what they may use ([D0120](decisions/2026-12-26.md#d0120-the-look-is-drawn-in-three-drafts-called-quiet-instrument-and-bold), [D0121](decisions/2026-12-26.md#d0121-each-draft-of-the-look-has-a-font-of-its-own-and-the-pick-decides-which-one-stays), [D0122](decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react), [D0131](decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged)) and what is read of the settings of Claude Code ([D0123](decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code), [D0132](decisions/2026-12-26.md#d0132-the-catalog-of-models-holds-the-auto-compact-window-that-claude-code-uses-by-default)). One question is the Quartermaster's to settle with a Proofmaster: [Q0018](questions/Q0018-where-a-choice-on-the-settings-page-is-kept.md).
- The script that updates the model prices is built as a draft. Its questions are answered ([D0126](decisions/2026-12-26.md#d0126-the-checks-of-the-python-scripts-use-the-python-that-is-already-on-the-machine), [D0127](decisions/2026-12-26.md#d0127-script-lint-and-script-format-are-required-checks-of-their-own), [D0128](decisions/2026-12-26.md#d0128-mypy-checks-the-types-of-the-python-scripts-as-a-required-check-of-its-own)), so it gets its type check and its three checks and then goes to review.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0012](questions/Q0012-look-of-the-list-of-sessions.md) asks how the list of sessions looks, in the nine points that are left after [D0124](decisions/2026-12-26.md#d0124-the-behavior-of-the-list-and-of-the-page-of-a-session-stays-as-it-is-built). The pick of a draft answers them, and the change that builds the final list waits for it.
- Question [Q0013](questions/Q0013-look-of-the-page-of-a-session.md) asks how the page of a session looks, in the six points that are left. The pick of a draft answers them, and the change that builds the final page waits for it.
- Question [Q0017](questions/Q0017-which-draft-and-which-logo.md) asks which draft and which logo the tool gets. It can be answered once the drafts exist, and the five changes that build the look wait for it.
- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- Nobody has tried `npm uninstall --global claude-lens`, which should remove the command that `npm link` added, because an agent may not write outside the project. Once the Commander has tried it, `README.md` can say how to remove the command ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)).
- The history has never read a copied transcript, a rewind or an agent that started an agent. The server now saves real sessions when a person starts it, which no agent has done. Before that, the Commander is asked to make one of each in a throwaway session: branch a session, rewind one, and have an agent start an agent. Gaps [G0005](backlog/G0005-turn-index-after-a-rewind.md) and [G0010](backlog/G0010-copies-of-a-transcript.md) wait for what these show.
- The script `npm run storybook` has never been started, because an agent may not start it. The Commander is asked to run it once and to say whether Storybook's interface opens at `http://localhost:6006` and shows the stories. The button in it that runs the tests is known not to work, as [Stories and component tests](design/0018-stories-and-component-tests.md#what-storybook-sends-and-loads) says.
- A plain `npm link` has never been run, because it writes outside the project, which an agent may not do. The Commander is asked to run `npm ci --ignore-scripts`, `npm run build` and `npm link` in a checkout once, and to say whether `claude-lens status` then says that claude-lens does not run. [Command line](design/0014-command-line.md#setting-up-and-updating) describes the set-up.
- Nobody has seen `claude-lens open` open a browser, because no agent may open one, and nobody has closed the terminal of a server that was started in the background. The Commander is asked to try both once, after the throwaway session and the plain `npm link` of the two requests above: `claude-lens start --detached`, then closing that terminal, then `claude-lens open` and `claude-lens stop` in another one. [Command line](design/0014-command-line.md#in-the-background) describes what should happen. Starting the server saves the real sessions into the history.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The second and the third change of the second milestone, which wait for no answer: the shared pieces and named sizes of the look ([G0043](backlog/G0043-look-of-tables-and-buttons-stands-twice.md)), and the check that the colors of a set can be told apart ([G0008](backlog/G0008-color-rules-without-a-check.md)), as [D0119](decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart) settles it. The [study](study/S0002-look-themes-and-settings.md#changes) has the split of the whole milestone.
- The fourth change of the second milestone, the route for the page of the settings, and the fifth, the three drafts of the look, which follows the second and the third.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

- No change adds a migration before gap [G0003](backlog/G0003-no-backup-before-a-migration.md) is closed, because the database can hold history now and nothing copies it before a migration. No change that is planned next needs one.
