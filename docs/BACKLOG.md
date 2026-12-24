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
| [B0001](backlog/B0001-rate-limit-words-read-as-a-rate-limit.md) | Checks | The `coderabbit` mode of `scripts/wait-for-pr.sh` prints `rate-limited` for any comment by CodeRabbit that contains the words "rate limit", also when the comment is a review of a change about rate limits. | C3 | Forgemaster | 2026-12-24T05:41:56Z |

## Gaps

| ID | Area | Gap | Priority | Found By | Created At |
| --- | --- | --- | --- | --- | --- |
| [G0001](backlog/G0001-waits-on-a-pull-request-that-is-not-open.md) | Checks | The `ready` and `approved` modes of `scripts/wait-for-pr.sh` do not notice that a pull request is merged or closed. They wait out their whole timeout and print `timeout`. | C4 | Recruit | 2026-12-24T06:38:19Z |
| [G0002](backlog/G0002-no-commands-for-review-threads.md) | Checks | The CodeRabbit process asks an agent to read, answer and resolve review threads, but no document gives a command for it, and `gh pr view --comments` leaves out the inline comments. | C4 | Recruit | 2026-12-24T06:38:19Z |
| [G0003](backlog/G0003-no-backup-before-a-migration.md) | Database | No backup is taken before a migration, so a migration that succeeds and is wrong cannot be undone, and history older than 30 days cannot be read again from the transcripts. | C3 | Forgemaster | 2026-12-24T09:26:06Z |
| [G0004](backlog/G0004-older-server-goes-on-writing.md) | Database | A server that is already running goes on writing when a newer server migrates the database, because it checks the version of the tables only when it opens the file. | C3 | Raider | 2026-12-24T10:59:26Z |
| [G0005](backlog/G0005-turn-index-after-a-rewind.md) | Product | Nobody knows which turn index Claude Code gives a prompt after a rewind. If it gives an earlier index again, the store drops that prompt and counts its calls towards the old turn. | C3 | Raider | 2026-12-24T10:59:26Z |
| [G0006](backlog/G0006-live-updates-wait-for-the-sweep.md) | Product | On Linux and Windows the server notices new lines of a session only with its sweep, up to 30 seconds late, because it watches the folder of the transcripts only on macOS. | C3 | Proofmaster | 2026-12-24T12:36:44Z |
| [G0007](backlog/G0007-start-up-code-of-the-web-app-has-no-test.md) | Checks | No test runs the start-up code of the web app in `main.tsx`, so a wrong router or a wrong adapter there shows only when a person opens the built app. | C4 | Forgemaster | 2026-12-24T13:20:25Z |
| [G0008](backlog/G0008-color-rules-without-a-check.md) | Checks | Some rules about colors are held by no check: a color given to a component in a `.tsx` file, a color inside a block such as `@media`, a color name written with an escape, and whether the sets for color blindness can really be told apart. | C4 | Assayer | 2026-12-24T13:20:25Z |
| [G0010](backlog/G0010-copies-of-a-transcript.md) | Database | A copy of a transcript, as a branched or resumed session makes one, can leave a history that depends on the order in which the files are read, and where the copy branched off is not kept. | C3 | Assayer | 2026-12-24T15:24:23Z |
| [G0011](backlog/G0011-rows-that-give-no-fact.md) | Product | Three kinds of rows that the reader understands give the history no fact: the start of a call, the link to a pull request and the move of a session to another folder. | C4 | Forgemaster | 2026-12-24T15:24:23Z |
| [G0012](backlog/G0012-problems-of-an-agents-small-file.md) | Checks | What the reader does not understand in the small file beside the transcript of an agent is counted in memory only, so the history cannot show that Claude Code has changed that file. | C4 | Forgemaster | 2026-12-24T15:24:23Z |
| [G0013](backlog/G0013-vitest-outside-the-source-folders.md) | Checks | The linter refuses an import of Vitest outside a test only in the source folders of the packages, so a TypeScript file elsewhere, such as one in `.storybook/`, can import it unnoticed. | C4 | Assayer | 2026-12-24T16:16:33Z |
| [G0014](backlog/G0014-loading-of-the-built-entries-by-import.md) | Checks | No test fails when the check of the built entries loads them with `import()` instead of `require`, so a build that only one of the two ways can load would pass. | C4 | Forgemaster | 2026-12-24T17:33:04Z |
| [G0015](backlog/G0015-no-stored-mark-for-a-file-set-aside.md) | Database | A transcript that the ingestion sets aside leaves no mark in the history, so a session that misses rows looks complete once the server has started anew. | C3 | Proofmaster | 2026-12-24T18:37:23Z |
