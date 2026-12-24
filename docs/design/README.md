# Design docs

Design docs describe what the system in this project is and how it works.
Both humans and AI agents read them. For the other docs, see the [docs index](../README.md).

Naming, front matter, splitting and writing conventions are defined in [.claude/rules/documentation.md](../../.claude/rules/documentation.md).

## Index

| ID | Title | Description | Created At | Updated At |
| --- | --- | --- | --- | --- |
| [0001](0001-architecture.md) | Architecture | What the project is, the parts it is made of and how they fit together. Start here. | 2026-12-22T21:14:21Z | 2026-12-24T09:44:30Z |
| [0002](0002-markdown-linting.md) | Markdown linting | How the repository's Markdown is linted, what is left out and why, how local and CI runs give the same result, and how the linter is kept up to date. | 2026-12-22T23:27:42Z | 2026-12-24T07:15:28Z |
| [0003](0003-waiting-for-pull-requests.md) | Waiting for pull requests | How the script that waits for a pull request works, how the CodeRabbit process uses it, and how it is tested. | 2026-12-24T05:39:52Z | 2026-12-24T06:35:28Z |
| [0004](0004-workspace-and-checks.md) | Workspace and checks | How the monorepo is laid out and built, how its imports resolve, and how the type check, the linter, the formatter, the tests and the coverage mark hold the code to its conventions. | 2026-12-24T06:52:18Z | 2026-12-24T08:36:01Z |
| [0005](0005-pricing.md) | Pricing | How BITE and the cost of a call are worked out, what the catalog of models holds, how a call gets its price from it, and what is reported instead of guessed. | 2026-12-24T08:05:05Z | 2026-12-24T08:25:56Z |
| [0006](0006-database-and-configuration.md) | Database and configuration | Where the tool keeps its files and who may read them, how the server opens its SQLite database, and how migrations bring the tables up to date. | 2026-12-24T08:04:10Z | 2026-12-24T09:37:26Z |
| [0007](0007-transcripts.md) | Transcripts | What the rows of Claude Code's transcripts look like, which typed facts the server reads from them, and what happens to a row or a field that it does not know or cannot read. | 2026-12-24T08:07:27Z | 2026-12-24T08:31:51Z |
