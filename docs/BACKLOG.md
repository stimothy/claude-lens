# Backlog

This file is the log of open defects and gaps, for humans and AI agents alike.
A defect (`B`) is something that does not work as intended. A gap (`G`) is something missing that is needed.
Each item's details live in its own file in [backlog/](backlog/).
Only open items are listed here. When an item is fixed, or will not be fixed, its row and file are removed.
The ID cell of each row links to that item's file.
This log can be read by anyone who can read the project, so an undisclosed security vulnerability never goes here: it is reported to the Commander privately.
How the backlog is written and indexed is defined in [.claude/rules/documentation.md](../.claude/rules/documentation.md).

## Priorities

An item's priority reflects how important it is and how much it affects the project or its users, and the priorities are explained in [the backlog priorities](../.claude/war-table/README.md#backlog-priorities).

## Defects

| ID | Area | Defect | Priority | Found By | Created At |
| --- | --- | --- | --- | --- | --- |
| [B0002](backlog/B0002-document-names-a-held-back-title.md) | Tooling | The design document of the session API says that a title can be missing because the reader held it back, but no reader holds a title back. | C4 | Raider | 2026-12-25T23:39:52Z |
| [B0003](backlog/B0003-missing-folder-of-transcripts-shows-as-two-problems.md) | Product | While Claude Code has not made its folder for transcripts yet, the first screen reports two problems on macOS, of which one is untrue, and one problem elsewhere, and none of them names the folder. | C4 | Recruit | 2026-12-25T23:39:52Z |

## Gaps

| ID | Area | Gap | Priority | Found By | Created At |
| --- | --- | --- | --- | --- | --- |
| [G0003](backlog/G0003-no-backup-before-a-migration.md) | Database | No backup is taken before a migration, so a migration that succeeds and is wrong cannot be undone, and history older than 30 days cannot be read again from the transcripts. | C3 | Forgemaster | 2026-12-24T09:26:06Z |
| [G0005](backlog/G0005-turn-index-after-a-rewind.md) | Product | Nobody knows which turn index Claude Code gives a prompt after a rewind. If it gives an earlier index again, the store drops that prompt and counts its calls towards the old turn. | C3 | Raider | 2026-12-24T10:59:26Z |
| [G0006](backlog/G0006-live-updates-wait-for-the-sweep.md) | Product | On Linux and Windows the server notices new lines of a session only with its sweep, up to 30 seconds late, because it watches the folder of the transcripts only on macOS. | C3 | Proofmaster | 2026-12-24T12:36:44Z |
| [G0008](backlog/G0008-color-rules-without-a-check.md) | Checks | Some rules about colors are held by no check: a color given in a `.tsx` file to a component other than a chart, a color inside a block such as `@media`, a color name written with an escape, and whether the sets for color blindness can really be told apart. | C4 | Assayer | 2026-12-24T13:20:25Z |
| [G0010](backlog/G0010-copies-of-a-transcript.md) | Database | A copy of a transcript, as a branched or resumed session makes one, can leave a history that depends on the order in which the files are read, and where the copy branched off is not kept. | C3 | Assayer | 2026-12-24T15:24:23Z |
| [G0011](backlog/G0011-rows-that-give-no-fact.md) | Product | Three kinds of rows that the reader understands give the history no fact: the start of a call, the link to a pull request and the move of a session to another folder. | C4 | Forgemaster | 2026-12-24T15:24:23Z |
| [G0012](backlog/G0012-problems-of-an-agents-small-file.md) | Checks | What the reader does not understand in the small file beside the transcript of an agent is counted in memory only, so the history cannot show that Claude Code has changed that file. | C4 | Forgemaster | 2026-12-24T15:24:23Z |
| [G0013](backlog/G0013-vitest-outside-the-source-folders.md) | Checks | The linter refuses an import of Vitest outside a test only in the source folders of the packages, so a TypeScript file elsewhere, such as one in `.storybook/`, can import it unnoticed. | C4 | Assayer | 2026-12-24T16:16:33Z |
| [G0014](backlog/G0014-loading-of-the-built-entries-by-import.md) | Checks | No test fails when the check of the built entries loads them with `import()` instead of `require`, so a build that only one of the two ways can load would pass. | C4 | Forgemaster | 2026-12-24T17:33:04Z |
| [G0015](backlog/G0015-no-stored-mark-for-a-file-set-aside.md) | Database | The mark of a session that misses rows is kept in memory only, so after a start the session looks complete until the reading meets the obstacle again. | C3 | Proofmaster | 2026-12-24T18:37:23Z |
| [G0016](backlog/G0016-claude-config-dir-is-not-read.md) | Product | claude-lens reads only `~/.claude`, so a user who moves the folder of Claude Code with `CLAUDE_CONFIG_DIR` gets no new sessions and no running state. | C3 | Forgemaster | 2026-12-24T23:03:09Z |
| [G0017](backlog/G0017-a-session-in-another-place-shows-as-not-running.md) | Product | A session that runs in a container or as another user shows as not running, because its process cannot be seen. | C4 | Proofmaster | 2026-12-24T23:03:09Z |
| [G0018](backlog/G0018-names-of-a-call-are-stored-without-the-guard.md) | Security | The reader stores six names of a call and two of a request as the transcript has them, without the guard for names that D0055 asks for. | C3 | Assayer | 2026-12-24T23:03:09Z |
| [G0019](backlog/G0019-charge-for-web-searches-is-in-no-cost.md) | Pricing | The charge for a web search is in no cost, so the cost of a session that searched the web is too low. | C3 | Proofmaster | 2026-12-25T01:05:42Z |
| [G0020](backlog/G0020-interval-for-slow-connections-has-no-test.md) | Checks | No test holds how often the server looks for connections that are too slow, so a wrong interval there would pass every check. | C4 | Raider | 2026-12-25T02:53:19Z |
| [G0021](backlog/G0021-two-tests-that-do-not-listen-for-the-error-of-a-cut-connection.md) | Checks | Two tests of the server wait on a connection that the server cuts and nobody hears its error in time, so they could fail on a system that reports the cut as an error. | C4 | Forgemaster | 2026-12-25T03:09:30Z |
| [G0023](backlog/G0023-unreadable-rows-of-calls-are-not-among-the-doubts.md) | Product | A row of a call that the reading could not read is counted only as a row that was not understood, so the cost and the BITE of its session can be too low without saying 'at least'. | C3 | Proofmaster | 2026-12-25T06:22:15Z |
| [G0024](backlog/G0024-check-of-the-built-server-leaves-its-folder-when-interrupted.md) | Checks | When the check of the built server is interrupted, its temporary home folder stays in the temporary folder of the system. | C4 | Proofmaster | 2026-12-25T07:24:06Z |
| [G0025](backlog/G0025-stories-near-their-time-limits-on-a-very-busy-computer.md) | Checks | On a very busy computer single stories run into the limit of 15 seconds for a whole test, and the longest wait of the story EveryMark comes close to its limit of one second. | C4 | Raider | 2026-12-25T09:20:15Z |
| [G0026](backlog/G0026-status-and-open-read-the-build-before-they-speak.md) | Product | When the built files cannot be read, `claude-lens status` and `claude-lens open` show that error and no longer say that the server runs. | C4 | Forgemaster | 2026-12-25T09:20:15Z |
| [G0028](backlog/G0028-a-watched-session-is-gone-through-at-every-event.md) | Product | While a page shows a running session, each event makes the server go through all calls of that session twice, once for its facts and once for its charts, which takes more than a second at each event for a session of 50,000 calls. | C3 | Quartermaster | 2026-12-25T11:12:06Z |
| [G0029](backlog/G0029-header-passes-the-edge-at-a-large-size-of-text.md) | Product | With a text size of 24 pixels or more, the list of themes in the header reaches past the edge of a window 320 pixels wide in a wide font. | C4 | Proofmaster | 2026-12-25T11:12:06Z |
| [G0030](backlog/G0030-doubts-that-the-charts-do-not-see-before-the-session-answers.md) | Product | Until the session answers again, its charts do not show a part that went missing, a web search added to a call that is already counted, or where exactly a call that was read late belongs. | C4 | Raider | 2026-12-25T12:08:24Z |
| [G0031](backlog/G0031-a-least-cost-below-a-cent-reads-at-least-zero.md) | Product | A cost that is at least some amount below a cent reads at least $0.00 in the list, among the facts of a session and above its chart, which says nothing. | C4 | Forgemaster | 2026-12-25T12:08:24Z |
| [G0032](backlog/G0032-design-document-of-the-web-app-is-past-its-length.md) | Tooling | The design document of the web app has more than 300 lines, the length at which the documentation rules ask for a split. | C4 | Forgemaster | 2026-12-25T15:46:20Z |
| [G0033](backlog/G0033-component-tests-once-could-not-reach-their-browser.md) | Checks | The component tests once could not reach their browser within 60 seconds on a quiet computer, and nobody found the cause. | C2 | Forgemaster | 2026-12-25T19:45:00Z |
| [G0035](backlog/G0035-no-page-explains-bite.md) | Product | Every session shows a figure called BITE, and no page says what it stands for or what it counts. | C3 | Recruit | 2026-12-25T23:39:52Z |
| [G0036](backlog/G0036-cost-does-not-say-what-it-is.md) | Product | The pages show a cost without saying that it is worked out from the prices of the API, so somebody with a subscription can take it for money that was charged. | C3 | Recruit | 2026-12-25T23:39:52Z |
| [G0037](backlog/G0037-readme-does-not-say-how-to-remove-the-command.md) | Product | The README does not say how to remove the command that npm link has added for the whole computer. | C4 | Recruit | 2026-12-25T23:39:52Z |
| [G0038](backlog/G0038-message-names-settings-but-no-file.md) | Product | When the port is taken, the message sends the user to the settings of claude-lens, and neither it nor the help says which file that is. | C3 | Recruit | 2026-12-25T23:39:52Z |
| [G0039](backlog/G0039-time-limits-that-depend-on-each-other.md) | Architecture | Two time limits work only because they are longer than two others, and no test or code holds that, so a change of one of the shorter ones can break a stop or a start unnoticed. | C4 | Assayer | 2026-12-25T23:39:52Z |
| [G0040](backlog/G0040-page-names-a-pause-of-the-server.md) | Architecture | The page says by itself that changes are found within 30 seconds, which is a value of the server, so a change of that value leaves a wrong sentence unnoticed. | C4 | Assayer | 2026-12-25T23:39:52Z |
| [G0041](backlog/G0041-kind-of-an-sqlite-failure-is-read-twice.md) | Architecture | Two topics of the server read the kind of an SQLite failure from an error with code of their own, so a change of what Node.js puts into the error has to be made twice. | C4 | Assayer | 2026-12-25T23:39:52Z |
| [G0042](backlog/G0042-copied-helpers-of-tests.md) | Checks | Three groups of tests hold the same helper functions as copies, so a change of one has to be made in each. | C4 | Assayer | 2026-12-25T23:39:52Z |
| [G0043](backlog/G0043-look-of-tables-and-buttons-stands-twice.md) | Product | The look of the tables and that of the buttons stand in two style sheets each, so a change of the look has to be made twice. | C4 | Assayer | 2026-12-25T23:39:52Z |
| [G0044](backlog/G0044-two-folders-with-too-many-files.md) | Architecture | The folder of the topic sessions of the server holds 24 files beside its subfolders and the root of the repository 48 JavaScript files, far more than the 10 at which the conventions ask for a look. | C4 | Assayer | 2026-12-25T23:39:52Z |
| [G0046](backlog/G0046-notice-of-a-stop-names-no-command.md) | Product | The page of a server that has stopped says to start it again, but not with which command. | C4 | Recruit | 2026-12-25T23:39:52Z |
| [G0047](backlog/G0047-command-line-does-not-know-short-help.md) | Product | The command does not understand -h and help, and does not say what is wrong with a port that is missing or negative. | C4 | Recruit | 2026-12-25T23:39:52Z |
| [G0049](backlog/G0049-waits-of-the-stories-have-no-limit-of-their-own.md) | Checks | The stories of the web app wait with the default limit of their library, which is one second, so a story can fail on a busy computer although the code is right. | C3 | Assayer | 2026-12-26T00:53:55Z |
| [G0050](backlog/G0050-integration-test-can-reach-its-time-limit-under-extreme-load.md) | Checks | Under extreme load an integration test of the server that writes a history first can reach its limit of 5 seconds, so it can fail although the code is right. | C4 | Forgemaster | 2026-12-26T00:53:55Z |
| [G0051](backlog/G0051-tests-of-the-launcher-fail-with-a-temporary-folder-inside-the-checkout.md) | Checks | Three tests of the launcher fail when the temporary folder of the system lies inside the checkout, because their made-up projects then find the installed packages of the checkout. | C4 | Forgemaster | 2026-12-26T00:53:55Z |
| [G0052](backlog/G0052-failed-build-can-end-with-a-line-of-success.md) | Build | When a package fails to build, the build goes on with the others and can end with a line of success, so only lines far above the end say that it failed. | C3 | Proofmaster | 2026-12-26T01:33:51Z |
