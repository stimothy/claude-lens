# Decisions

This file is the registry of the project's standing decisions, for humans and AI agents alike.
It lists only standing decisions. A decision that is replaced or removed leaves the registry, but its ledger entry stays and records what happened.
Each decision's full record lives in its daily ledger in [decisions/](decisions/README.md). The ID cell of each row links to that decision's section in its ledger.
Before changing something a standing decision covers, check here first. Changing a standing decision means recording a new decision that replaces it.
How decisions are recorded is defined in [.claude/rules/documentation.md](../.claude/rules/documentation.md).

## Standing decisions

| ID | Area | Decision | Decided By | Created At |
| --- | --- | --- | --- | --- |
| [D0001](decisions/2026-12-22.md#d0001-prepare-the-repository-for-the-public) | Repository | The repository is a public open-source project. It carries the usual community files, a code owners file, a ruleset on its default branch and private vulnerability reporting, and the War Table and code conventions files are committed as they were installed. | Commander | 2026-12-22T23:29:11Z |
| [D0002](decisions/2026-12-22.md#d0002-clean-up-after-every-merge) | Process | After every merge, the Quartermaster updates the local `master` of the Commander's checkout and removes the worktree and the branches of the change. | Commander | 2026-12-22T23:29:11Z |
| [D0003](decisions/2026-12-22.md#d0003-follow-the-setup-of-the-other-projects) | Repository | The ruleset, the merge settings, the code of conduct, the security reporting and the Dependabot settings follow those of the Commander's projects code-conventions and claude-war-table. | Commander | 2026-12-22T23:29:11Z |
| [D0004](decisions/2026-12-22.md#d0004-require-the-markdown-lint-check) | Checks | The repository's Markdown is linted with markdownlint-cli2 on every pull request, and the ruleset requires the `Markdown lint` check on a branch that is up to date with `master`. | Commander | 2026-12-22T23:29:11Z |
| [D0005](decisions/2026-12-22.md#d0005-how-the-reference-setup-was-applied) | Repository | Where the two reference projects differ, code-conventions is followed. Their release process, their CodeRabbit process and their scripts are left out until the Commander asks for them. | Quartermaster | 2026-12-22T23:29:11Z |
| [D0006](decisions/2026-12-24.md#d0006-take-over-the-coderabbit-process-and-the-wait-script) | Checks | The project follows the CodeRabbit process of the Commander's other projects, and it has their script that waits for a pull request, `scripts/wait-for-pr.sh`. | Commander | 2026-12-24T05:41:56Z |
| [D0007](decisions/2026-12-24.md#d0007-test-the-wait-script-in-plain-bash) | Checks | The tests of `scripts/wait-for-pr.sh` are written in plain bash, with no test framework. A job named `Script tests` runs them on every pull request, and the ruleset does not require it. | Quartermaster | 2026-12-24T05:41:56Z |
| [D0008](decisions/2026-12-24.md#d0008-how-the-coderabbit-process-was-fitted-to-draft-pull-requests) | Checks | The wait for CodeRabbit's first comment starts when a pull request is marked ready, and the merge gate asks that every check passes or is skipped, also one that is not required. The script skips CodeRabbit's notice that it does not review a draft, and knows CodeRabbit's reactions by the login `coderabbitai[bot]`. | Forgemaster | 2026-12-24T05:41:56Z |
