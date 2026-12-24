# Design docs

Design docs describe what the system in this project is and how it works.
Both humans and AI agents read them. For the other docs, see the [docs index](../README.md).

Naming, front matter, splitting and writing conventions are defined in [.claude/rules/documentation.md](../../.claude/rules/documentation.md).

## Index

| ID | Title | Description | Created At | Updated At |
| --- | --- | --- | --- | --- |
| [0001](0001-architecture.md) | Architecture | What the project is, the parts it is made of and how they fit together. Start here. | 2026-12-22T21:14:21Z | 2026-12-26T08:24:09Z |
| [0002](0002-markdown-linting.md) | Markdown linting | How the repository's Markdown is linted, what is left out and why, how local and CI runs give the same result, and how the linter is kept up to date. | 2026-12-22T23:27:42Z | 2026-12-24T07:15:28Z |
| [0003](0003-waiting-for-pull-requests.md) | Waiting for pull requests | How the script that waits for a pull request works, how the CodeRabbit process uses it, the commands for review threads, and how the script is tested. | 2026-12-24T05:39:52Z | 2026-12-24T20:07:31Z |
| [0004](0004-workspace-and-checks.md) | Workspace and checks | How the monorepo is laid out and built, how its imports resolve, and how the type check, the linter, the formatter, the tests and the coverage mark hold the code to its conventions, the Python scripts included. | 2026-12-24T06:52:18Z | 2026-12-26T08:24:09Z |
| [0005](0005-pricing.md) | Pricing | How BITE and the cost of a call are worked out, what the catalog of models holds, how a call gets its price from it, and what is reported instead of guessed. | 2026-12-24T08:05:05Z | 2026-12-25T22:42:57Z |
| [0006](0006-database-and-configuration.md) | Database and configuration | Where the tool keeps its files and who may read them, what the user can set, how only one server at a time uses the history, how the server opens its SQLite database, and how migrations bring the tables up to date. | 2026-12-24T08:04:10Z | 2026-12-26T02:06:51Z |
| [0007](0007-transcripts.md) | Transcripts | What the rows of Claude Code's transcripts look like, which typed facts the server reads from them, and what happens to a row or a field that it does not know or cannot read. | 2026-12-24T08:07:27Z | 2026-12-24T21:55:16Z |
| [0008](0008-following-transcripts.md) | Following transcripts | How the server finds Claude Code's transcripts, reads what is added to them without disturbing a session, tells a replaced file from a grown one, and hands each complete line on. | 2026-12-24T10:23:46Z | 2026-12-26T03:49:48Z |
| [0009](0009-session-store.md) | Session store | Which tables hold the history of the sessions and what each value means, how saving the same thing again changes nothing, and what the queries over the history have to watch for. | 2026-12-24T10:15:28Z | 2026-12-25T01:21:16Z |
| [0010](0010-web-app.md) | Web app | How the web app is laid out and built, what its frame gives every page, how it asks the server, how it fits a narrow screen, how its theme works, how it draws charts, and how it is kept from loading anything from outside. | 2026-12-24T11:24:00Z | 2026-12-26T08:24:09Z |
| [0011](0011-ingestion.md) | Ingestion | How the server reads the transcripts into its history: which row becomes what, how turns and problems are counted, what happens when something fails, what the status tells, and when a file is read again. | 2026-12-24T16:01:57Z | 2026-12-25T01:21:16Z |
| [0012](0012-http-server.md) | HTTP server | How the local server starts and stops, which requests it answers and which it refuses, what it writes to the terminal, how it serves the web app, and where the later parts of the tool plug in. | 2026-12-24T19:31:29Z | 2026-12-26T01:46:48Z |
| [0012](0012-updating-the-prices.md) | Updating the prices | How the script that compares the catalog of models and prices with Claude's documentation is used, how it reads the two pages, what it writes, and what it leaves to a person. | 2026-12-24T18:03:15Z | 2026-12-24T18:03:15Z |
| [0013](0013-session-api.md) | Session API | Which routes tell the pages about sessions and the reading, which events say that something changed, what each answer holds and may leave open, how the figures are worked out, how a running session is recognized, and what a page has to keep to. | 2026-12-24T22:16:05Z | 2026-12-26T03:49:48Z |
| [0014](0014-command-line.md) | Command line | How the command claude-lens starts the server in the terminal or in the background with a log, finds the one that runs, tells its status, opens its page and stops it, how it is set up and updated, and how it notices an old or a missing build. | 2026-12-25T03:34:06Z | 2026-12-26T02:06:51Z |
| [0015](0015-live-updates.md) | Live updates | How the pages of a browser share one stream of events, what each event makes a page ask for, what a page says when it has lost the server or has stopped it, and how it shows the state of the reading. | 2026-12-25T03:39:37Z | 2026-12-26T08:24:09Z |
| [0016](0016-session-pages.md) | Session pages | What the pages of the web app show of the sessions, what they say of what is not known, and what they do when the server gives no answer. | 2026-12-25T05:44:33Z | 2026-12-26T08:24:09Z |
| [0017](0017-roadmap.md) | Roadmap | The milestones in which claude-lens is built, what the first one holds, what each later one brings and has to watch for, and what the tool is not going to do. | 2026-12-25T22:33:31Z | 2026-12-26T07:57:36Z |
| [0018](0018-stories-and-component-tests.md) | Stories and component tests | What a story of the web app has to pass as a component test, at which widths and in which font it is drawn, which packages and which browser these tests need, and what Storybook sends and loads. | 2026-12-26T06:55:51Z | 2026-12-26T06:55:51Z |
