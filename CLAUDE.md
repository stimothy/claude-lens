# CLAUDE.md

This file is the entry point for AI agents. Read it fully before changing anything.

This project is worked on with the Claude War Table, a team of Claude agents led by the Commander. The Commander starts work by launching the Quartermaster with `claude --agent quartermaster`.

- Read [docs/README.md](docs/README.md), the docs index, to find your way around the project's documentation.
- Read [.claude/war-table/README.md](.claude/war-table/README.md) for how the War Table works.
- Read [.claude/rules/documentation.md](.claude/rules/documentation.md) before editing `CLAUDE.md`, `AGENTS.md`, `README.md` or anything under `docs/`.
- Do not invent build or test commands.

The project adds its own commands and rules below this line.

- Install the linter with `npm ci --ignore-scripts`. It needs Node.js 22 or later.
- Run `npm run lint:md` after changing any Markdown file, and fix what it reports. `npm run lint:md:fix` applies the automatic fixes. Never change quoted words to satisfy the linter: before running the automatic fixes, put an HTML comment holding `markdownlint-disable` before a quote it reports and one holding `markdownlint-restore` after it. Do not end with `markdownlint-enable`, which also turns on the rules the project turned off.
- Read [docs/design/0002-markdown-linting.md](docs/design/0002-markdown-linting.md) before changing `.markdownlint-cli2.jsonc` or the lint workflow.

## Rules for working in this repository

- Pin GitHub Actions to full commit SHAs with a `# vX.Y.Z` comment. Use least-privilege permissions.
- Add no placeholder tooling, such as a package manifest or a build file, until it is needed.
- Report security issues through private vulnerability reporting ([SECURITY.md](SECURITY.md)), never in public issues, pull requests or discussions.
- The repo is public: never commit secrets, credentials or tokens.
- Put temp files outside the repo.

## Git and pull requests

The rules in this section are for the agents that work for the Commander in this repository, and an agent helping someone else contribute from a fork follows [CONTRIBUTING.md](CONTRIBUTING.md) instead. Among the Commander's agents, git remotes and pull requests belong to the Quartermaster: it pushes, and it opens and merges pull requests. No other agent pushes, or opens, changes or merges a pull request. A Forgemaster commits only to the branch of its change.

- Work on a branch and open a pull request. Name the branch `<type>/<short-kebab-summary>`, with the Conventional Commits type of the pull request title, such as `docs/record-initial-decisions`. Never push to `master` (a ruleset blocks it) and never force-push it.
- Open the pull request as a draft with the template in `.github/PULL_REQUEST_TEMPLATE.md`. Mark it ready for review when its turn comes.
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `ci:`) for pull request titles and commit messages. Squash merge only.
- The required check is `Markdown lint`. The ruleset requires it by name, on a branch that is up to date with `master`: never rename the job. Only the Commander decides which checks are required.
- Update a branch from `master` by rebasing: `git fetch origin && git rebase origin/master`, then `git push --force-with-lease`. Never merge `master` into a branch and never use plain `--force`.
- The ruleset requires 0 approvals, but `CODEOWNERS` (`* @stimothy`) stands for this rule: the Commander decides whether a pull request from anyone else is valid, and approves it before it merges.
- Dependabot pull requests upgrade dependencies, which is R1. Merge them only on the Commander's instruction.

**Merge gate.** Merge your own pull request only when all of these hold:

- you are acting for the Commander;
- every required check passes;
- every review thread is resolved;
- the branch is up to date with `master`.

Then merge with `gh pr merge <n> --squash`. Never use `--admin`.

**After the merge.** Clean up as the last step:

1. In the main checkout, fast-forward the local `master`: with `git pull --ff-only` when it is on `master`, or with `git fetch origin master:master` when it is on another branch, where a pull would leave `master` behind. Never discard uncommitted changes there. If the fast-forward cannot run cleanly, stop and tell the Commander.
2. Remove the change's worktree with `git worktree remove <path>`.
3. Delete its local branch. `git branch -d` refuses it, because the merge was squashed. First confirm that the pull request is merged and that the branch has no commit that was not in it: `gh pr view <n> --json state,headRefOid` shows `MERGED`, and `git merge-base --is-ancestor <branch> <headRefOid>` succeeds. Then run `git branch -D <branch>`. GitHub deletes the remote branch on merge.
