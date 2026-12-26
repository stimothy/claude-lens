# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The second milestone, with the look, the themes and the page for the settings, has its [study](study/S0002-look-themes-and-settings.md), in ten changes. Three of its questions are the Quartermaster's to settle with a Proofmaster: [Q0018](questions/Q0018-where-a-choice-on-the-settings-page-is-kept.md), [Q0019](questions/Q0019-default-auto-compact-window-in-the-catalog.md) and [Q0021](questions/Q0021-whether-the-drafts-of-the-look-are-merged.md).
- The script that updates the model prices is built and waits, as a draft, for the answers to [Q0009](questions/Q0009-python-for-the-checks-of-the-scripts.md) and [Q0010](questions/Q0010-required-checks-for-the-python-scripts.md).

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0009](questions/Q0009-python-for-the-checks-of-the-scripts.md) asks which Python the checks of the Python scripts use, and [Q0010](questions/Q0010-required-checks-for-the-python-scripts.md) whether their lint and their format check are required checks of their own. The script that updates the model prices waits for both.
- Question [Q0012](questions/Q0012-look-of-the-list-of-sessions.md) asks how the list of sessions looks and behaves, in nineteen points with drafts. The first option of each is built meanwhile. The pick of a draft answers nine of them, and the other ten are about behavior: one word, that all stay as built, answers those. The change of the second milestone that builds the final list waits for it.
- Question [Q0013](questions/Q0013-look-of-the-page-of-a-session.md) asks how the page of a session looks and behaves, in nine points with drafts. Four of them are on its charts. One of the other five touches security: what the tab of the browser is called. The first option of each is built meanwhile. The pick of a draft answers six of them, the name of the tab is asked by itself, one is about behavior, and one moves to the third milestone. The change of the second milestone that builds the final page waits for it.
- Question [Q0015](questions/Q0015-drafts-of-the-look-and-what-they-may-use.md) asks what the three drafts of the look are, and whether they may use a font or a package of icons that the project does not have. The change that draws the drafts waits for it.
- Question [Q0016](questions/Q0016-what-is-read-of-the-settings-of-claude-code.md) asks what the tool may read of the settings files of Claude Code, which can hold secrets. The route for the page of the settings waits for it.
- Question [Q0017](questions/Q0017-which-draft-and-which-logo.md) asks which draft and which logo the tool gets. It can be answered once the drafts exist, and the five changes that build the look wait for it.
- Question [Q0014](questions/Q0014-trace-of-a-failed-run-of-the-whole-flow.md) asks whether a failed run of the tests of the whole flow uploads its trace, which anybody could then download for a week. It uploads nothing meanwhile, and nothing waits for the answer.
- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- Nobody has tried `npm uninstall --global claude-lens`, which should remove the command that `npm link` added, because an agent may not write outside the project. Once the Commander has tried it, `README.md` can say how to remove the command ([G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md)).
- Question [Q0011](questions/Q0011-type-checker-for-the-python-scripts.md) asks whether a type checker checks the Python scripts. Nothing waits for the answer.
- Question [Q0008](questions/Q0008-left-over-copies-of-removed-text.md) asks whether the history also removes the rare copies of a removed text that stay in the database file. Nothing waits for the answer.
- The history has never read a copied transcript, a rewind or an agent that started an agent. The server now saves real sessions when a person starts it, which no agent has done. Before that, the Commander is asked to make one of each in a throwaway session: branch a session, rewind one, and have an agent start an agent. Gaps [G0005](backlog/G0005-turn-index-after-a-rewind.md) and [G0010](backlog/G0010-copies-of-a-transcript.md) wait for what these show.
- The script `npm run storybook` has never been started, because an agent may not start it. The Commander is asked to run it once and to say whether Storybook's interface opens at `http://localhost:6006` and shows the stories. The button in it that runs the tests is known not to work, as [Stories and component tests](design/0018-stories-and-component-tests.md#what-storybook-sends-and-loads) says.
- A plain `npm link` has never been run, because it writes outside the project, which an agent may not do. The Commander is asked to run `npm ci --ignore-scripts`, `npm run build` and `npm link` in a checkout once, and to say whether `claude-lens status` then says that claude-lens does not run. [Command line](design/0014-command-line.md#setting-up-and-updating) describes the set-up.
- Nobody has seen `claude-lens open` open a browser, because no agent may open one, and nobody has closed the terminal of a server that was started in the background. The Commander is asked to try both once, after the throwaway session and the plain `npm link` of the two requests above: `claude-lens start --detached`, then closing that terminal, then `claude-lens open` and `claude-lens stop` in another one. [Command line](design/0014-command-line.md#in-the-background) describes what should happen. Starting the server saves the real sessions into the history.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The second and the third change of the second milestone, which wait for no answer: the shared pieces and named sizes of the look ([G0043](backlog/G0043-look-of-tables-and-buttons-stands-twice.md)), and the check that the colors of a set can be told apart ([G0008](backlog/G0008-color-rules-without-a-check.md)), as [D0119](decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart) settles it. The [study](study/S0002-look-themes-and-settings.md#changes) has the split of the whole milestone.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

- No change adds a migration before gap [G0003](backlog/G0003-no-backup-before-a-migration.md) is closed, because the database can hold history now and nothing copies it before a migration. No change that is planned next needs one.
