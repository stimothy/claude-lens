# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The first series of the product is being built: a thin slice from a transcript on disk to a chart on the screen, in the fifteen changes that study [S0001](study/S0001-product-architecture-and-roadmap.md) lists. The workspace with its checks, the model catalog, the database, the reading of transcript rows, the session store with its second migration, the following of transcript files, the frame of the web app, the ingestion, which follows the files and saves what they hold into the history, the HTTP server, which checks where a request comes from, tells its health, stops in order and serves the web app, the package of the types that the server and the web app share, the routes that tell the pages about the sessions, the page that lists the sessions, the reading of the transcripts in the running server with its live events, the command `claude-lens` with `start`, `stop` and `status`, the list that updates by itself and marks a session that is incomplete, the rest of the command line, which runs the server in the background and opens the page, the page of a session with what is known of it, and the charts on that page, which show how its BITE and its cost grew, and the test of the whole flow in a real browser, with the check `End-to-end tests`, have landed. A last pull request, documentation only, moves the roadmap into a design document and removes the study, and ends the series.
- The script that updates the model prices is built and waits, as a draft, for the answers to [Q0009](questions/Q0009-python-for-the-checks-of-the-scripts.md) and [Q0010](questions/Q0010-required-checks-for-the-python-scripts.md).

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0009](questions/Q0009-python-for-the-checks-of-the-scripts.md) asks which Python the checks of the Python scripts use, and [Q0010](questions/Q0010-required-checks-for-the-python-scripts.md) whether their lint and their format check are required checks of their own. The script that updates the model prices waits for both.
- Question [Q0012](questions/Q0012-look-of-the-list-of-sessions.md) asks how the list of sessions looks and behaves, in eighteen points with drafts. The first option of each is built meanwhile, and nothing waits for the answer.
- Question [Q0013](questions/Q0013-look-of-the-page-of-a-session.md) asks how the page of a session looks and behaves, in nine points with drafts. Four of them are on its charts. One of the other five touches security: what the tab of the browser is called. The first option of each is built meanwhile, and nothing waits for the answer.
- Question [Q0014](questions/Q0014-trace-of-a-failed-run-of-the-whole-flow.md) asks whether a failed run of the tests of the whole flow uploads its trace, which anybody could then download for a week. It uploads nothing meanwhile, and nothing waits for the answer.
- The tests of the whole flow do not count toward the coverage mark, which departs from the words of the option that the Commander chose for the mark, "the mark counts all of them". [D0113](decisions/2026-12-25.md#d0113-the-whole-flow-is-tested-in-a-real-browser-against-the-built-command-outside-the-coverage-mark) has the reasons, and it is the Commander's to change.
- Question [Q0011](questions/Q0011-type-checker-for-the-python-scripts.md) asks whether a type checker checks the Python scripts. Nothing waits for the answer.
- Question [Q0008](questions/Q0008-left-over-copies-of-removed-text.md) asks whether the history also removes the rare copies of a removed text that stay in the database file. Nothing waits for the answer.
- The history has never read a copied transcript, a rewind or an agent that started an agent. The server now saves real sessions when a person starts it, which no agent has done. Before that, the Commander is asked to make one of each in a throwaway session: branch a session, rewind one, and have an agent start an agent. Gaps [G0005](backlog/G0005-turn-index-after-a-rewind.md) and [G0010](backlog/G0010-copies-of-a-transcript.md) wait for what these show.
- The script `npm run storybook` has never been started, because an agent may not start it. The Commander is asked to run it once and to say whether Storybook's interface opens at `http://localhost:6006` and shows the stories. The button in it that runs the tests is known not to work, as [Web app](design/0010-web-app.md) says.
- A plain `npm link` has never been run, because it writes outside the project, which an agent may not do. The Commander is asked to run `npm ci --ignore-scripts`, `npm run build` and `npm link` in a checkout once, and to say whether `claude-lens status` then says that claude-lens does not run. [Command line](design/0014-command-line.md#setting-up-and-updating) describes the set-up.
- Nobody has seen `claude-lens open` open a browser, because no agent may open one, and nobody has closed the terminal of a server that was started in the background. The Commander is asked to try both once, after the throwaway session and the plain `npm link` of the two requests above: `claude-lens start --detached`, then closing that terminal, then `claude-lens open` and `claude-lens stop` in another one. [Command line](design/0014-command-line.md#in-the-background) describes what should happen. Starting the server saves the real sessions into the history.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The second milestone, with the look, the themes and the settings page, follows the first series and gets a study of its own.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

- No change adds a migration before gap [G0003](backlog/G0003-no-backup-before-a-migration.md) is closed, because the database can hold history now and nothing copies it before a migration. No change that is planned next needs one.
