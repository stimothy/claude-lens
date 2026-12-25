# CLAUDE.md

This file is the entry point for AI agents. Read it fully before changing anything.

This project is worked on with the Claude War Table, a team of Claude agents led by the Commander. The Commander starts work by launching the Quartermaster with `claude --agent quartermaster`.

- Read [docs/README.md](docs/README.md), the docs index, to find your way around the project's documentation.
- Read [.claude/war-table/README.md](.claude/war-table/README.md) for how the War Table works.
- Read [.claude/rules/documentation.md](.claude/rules/documentation.md) before editing `CLAUDE.md`, `AGENTS.md`, `README.md` or anything under `docs/`.
- Do not invent build or test commands.

The project adds its own commands and rules below this line.

- Install the dependencies with `npm ci --ignore-scripts`. They need Node.js 24.15 or later, but not 25, which Vitest does not support.
- Build every package with `npm run build`. Then run `npm run test:build`, which loads what was built and runs the built server and the built command in a temporary home folder, after adding a package or a file that the built code loads, and after changing the start-up code of the server, the command line or `build.mjs`. Run `npm run test:end-to-end`, also after the build, whenever code in `packages/`, anything in `end-to-end/` or `playwright.config.mjs` changed, and after an upgrade of a package that the flows or the build use.
- Run `npm run typecheck`, `npm run lint`, `npm run format` and `npm test` after changing code or a configuration file, and fix what they report. `npm run lint:fix` and `npm run format:fix` apply the automatic fixes. `npm test` removes `test-reports/` and runs `test:unit`, `test:integration`, `test:component` and `test:coverage` in this order. The last one runs no test: it fails when the other three together ran less than 80% of the lines of a package. Run a single test file with `npx vitest run <file>`, and a single story file with `npx vitest run --config vitest.component.config.mjs <file>`, which both leave the mark out.
- `npm test`, `npm run test:component` and `npm run test:end-to-end` need a browser, which `npm run browser:install` downloads. An agent never installs it without `PLAYWRIGHT_BROWSERS_PATH` set to a folder that its brief allows, and sets the same variable for the tests: without it, the command writes to the home folder. Do not follow the command that Playwright's error message suggests, which leaves the variable out.
- `npm run storybook` starts the interface of Storybook, for people only. Never run it or `storybook dev` as an agent, and never open that interface: it loads news from the internet and writes to the home folder.
- Name a unit test `<file>.test.ts`, an integration test, which reaches a real edge, `<file>.integration.test.ts`, a component test `<file>.stories.tsx`, a test of the whole flow `end-to-end/<flow>.end-to-end.test.ts` and a shared test helper `<name>.test-helper.ts`. Only an integration test opens a database, and only in a temporary folder of its own, never in the home folder. A test under any other name never runs, so the linter refuses to import Vitest elsewhere in the `src` of a package. Write TypeScript only in `.ts` and `.tsx` files.
- Put a type that the server and the web app share into `packages/contract`, never a value: no enum, constant, function or schema. Read [How packages reach each other](docs/design/0004-workspace-and-checks.md#how-packages-reach-each-other) before one package imports another for the first time or before changing `workspaces` in `package.json`.
- Name a file of the server after its layer: `*-controller.ts`, `*-service.ts` or `*-repository.ts`. The linter knows the layers by these names, and a file without one may import none of them. Import another topic only through its `index.ts`.
- Add a new topic of the server to `SERVER_TOPICS` in `eslint.boundaries.mjs`, below every topic it imports. Add a new topic of the web app to `WEB_TOPICS` and one of the command line to `CLI_TOPICS` in the same way. Change a boundary policy test-first in `eslint.boundaries.test.mjs`.
- Add a migration at the end of `MIGRATIONS` in `packages/server/src/database/migrations.ts`, and never change, move or remove one that is merged. Read [docs/design/0006-database-and-configuration.md](docs/design/0006-database-and-configuration.md) before changing the topics `configuration` and `database`, and before writing code that writes to the database, in any topic. Write to it only inside `inWriteTransaction`.
- Read [docs/design/0009-session-store.md](docs/design/0009-session-store.md) before changing the topic `sessions` or a table of the history, and before writing a query over it. Save only through the `SessionService`, and give every one of them the same `FiguresService` as the routes: it forgets the remembered figures of what was saved.
- Read [docs/design/0013-session-api.md](docs/design/0013-session-api.md) before changing the topic `live`, `sessions/figures/`, `sessions/overview/` or what `ingestion` shows to a page, and before writing code of a page that asks these routes or listens to the events. No route shows a text of a session other than its title.
- Read [docs/design/0012-http-server.md](docs/design/0012-http-server.md) before changing the topic `http-server` or the start-up code directly in `packages/server/src/`, and before adding a route. A `GET` never changes anything, and a change demands `Content-Type: application/json`. Mount the routes of a topic in `startServer`, below `/api`, and never answer past the checks of `createApplication`. Import `hono` only in a controller and in the topic `http-server`.
- Show or log an error only through the function that `packages/server/src/error-disclosure.ts` makes, never by its message or its stack. Write to the terminal only through what the code is handed: in the server the `Program` that the start-up code holds or the function `report`, in the command line the `Output` that `main.ts` makes from the class `Terminal`. Never use the `console` or the streams of the process elsewhere. Only the launcher in `packages/cli/bin/` uses the console, because it runs before anything that is built. Add a class to the list there only when its message can quote nothing of a session, and change the test of the list with it.
- Never run the start-up code or the command `claude-lens` with the real home folder or let a test listen on the port 25367: pass a temporary home folder and the port 0, for the command with `HOME=<folder>` and `start --port 0`. The one exception is the test of the whole flow that starts its server a second time: it passes the port that the system gave the first start. After a `start --detached`, stop the server that it leaves: with the command `stop`, or by its process ID. Never run `claude-lens open` as an agent, and let no test or check start the program of the system that opens a browser: give the commands a made-up `Browser`, and `SystemBrowser` a program that the test has written. Never run a plain `npm link` as an agent, which writes outside the project: use `node_modules/.bin/claude-lens`. Never open `server.lock` in any other way than through `ServerLock`, not even to read it, and hold it whenever you open the database for writing.
- Read [docs/design/0014-command-line.md](docs/design/0014-command-line.md) before changing `packages/cli`, `build.mjs` or the file `server.json`. Send no signal but 0 to a process, and ask a server for nothing but its health before that has matched its file. Keep `packages/cli/bin/` small and free of anything that has to be built, and `claude-lens.mjs` there free of anything but the check of the version of Node.js.
- Read [docs/design/0011-ingestion.md](docs/design/0011-ingestion.md) before changing the topic `ingestion`. Raise `READER_VERSION` in `packages/server/src/ingestion/reader-version.ts` whenever the same row of a transcript would lead to something else in the history, also when the change is in `transcripts`.
- Read [docs/design/0004-workspace-and-checks.md](docs/design/0004-workspace-and-checks.md) before changing a `tsconfig` file, the configuration of ESLint, Prettier, Vitest or Playwright, anything in `end-to-end/`, or the code workflow. No comment in the code turns off a check: not the linter, the type checker, the coverage count or the formatter. Leave no test out, turn none around and run none again after a failure: `skip`, `only`, `todo`, `skipIf`, `runIf`, `fails` and `retry` are refused, and in `end-to-end/` also `fixme`, `fail`, `slow`, `retries` and every limit or pause of a test's own. Take `test` there from `whole-flow.test-helper.ts`, never from Playwright.
- Run `npm run lint:md` after changing any Markdown file, and fix what it reports. `npm run lint:md:fix` applies the automatic fixes. Never change quoted words to satisfy the linter: before running the automatic fixes, put an HTML comment holding `markdownlint-disable` before a quote it reports and one holding `markdownlint-restore` after it. Do not end with `markdownlint-enable`, which also turns on the rules the project turned off.
- Read [docs/design/0005-pricing.md](docs/design/0005-pricing.md) before changing a price or anything else in `packages/server/src/pricing/`. Never overwrite a price that has changed: add the new one with its date.
- Check every answer of the server in the web app with a schema of its own in `packages/web/src/api/answers/`, made with `schemaOf<Type>()` of the type in `packages/contract`. An object type of the contract is an interface, or `Record<string, never>` for an object without a property, because an empty interface accepts nearly any value. A set of names or a tagged choice is a union, and nothing is an intersection. A schema of an answer uses none of `.default`, `.catch`, `z.coerce` and `z.custom`, which `schemaOf` does not refuse. Import `z` only from `answers/zod.ts`, never from `zod`.
- Ask the server only through the port `Api`, and ask again only through the `RequestGate`: never call `refetch`, `refetchQueries` or `invalidateQueries` elsewhere, because their default cancels a request in flight. Use `fetch`, `EventSource` and the like only in an adapter that `eslint.network.mjs` lists by name.
- Read [docs/design/0010-web-app.md](docs/design/0010-web-app.md) before changing anything in `packages/web`, and [docs/design/0016-session-pages.md](docs/design/0016-session-pages.md) before changing its topic `sessions`. Name a color only in `packages/web/src/theme/theme.css`. Load nothing from another address, and never widen the content security policy to get past an error. Add an installed package that the web app imports to `LOADED_PACKAGES` in `vitest.component.config.mjs`. Import `recharts` only in the topic `charts`. Every story runs in a window 1200 pixels wide and then in one of 320, so write a `play` function that works at both.
- Read [docs/design/0015-live-updates.md](docs/design/0015-live-updates.md) before changing `live/`, `connection/` or `reading/` in `packages/web/src`, and before a page asks for something new: name in `ask-at-news.ts` which event asks for it again. Reach the events and the other pages only through the port `LiveUpdates`. Raise the number in `SHARED_NAME` whenever a message between the pages changes.
- Read [docs/design/0002-markdown-linting.md](docs/design/0002-markdown-linting.md) before changing `.markdownlint-cli2.jsonc` or the lint workflow.
- Run `npm run test:scripts` after changing anything in `scripts/`. It needs bash and jq, and no install.
- Read [docs/design/0003-waiting-for-pull-requests.md](docs/design/0003-waiting-for-pull-requests.md) before changing `scripts/wait-for-pr.sh`, its tests or the test workflow.

## Rules for working in this repository

- Pin GitHub Actions to full commit SHAs with a `# vX.Y.Z` comment. Use least-privilege permissions.
- Add no placeholder tooling, such as a package manifest or a build file, until it is needed.
- Report security issues through private vulnerability reporting ([SECURITY.md](SECURITY.md)), never in public issues, pull requests or discussions.
- The repo is public: never commit secrets, credentials or tokens.
- Put temp files outside the repo.
- The Quartermaster makes the decisions. A Forgemaster, or any other agent that the Quartermaster starts, settles no choice above R6 alone: it brings the choice to the Quartermaster with its options and a recommendation.
- Change a document in the pull request that makes the change necessary, never at the end of a series. Every change keeps [docs/design/0001-architecture.md](docs/design/0001-architecture.md) true to what is built.
- A flaky test is a failure. Fix it when it shows, in a change of its own first when the pull request that met it did not cause it. Never run a check again to get a pass. This rule governs where the War Table's own instructions allow one more run of a flaky check.

## Git and pull requests

Git remotes and pull requests belong to the Quartermaster: it pushes, and it opens and merges pull requests. No other agent pushes, or opens, changes or merges a pull request. A Forgemaster commits only to the branch of its change.

- Work on a branch and open a pull request. Name the branch `<type>/<short-kebab-summary>`, with the Conventional Commits type of the pull request title, such as `docs/record-initial-decisions`. Never push to `master` (a ruleset blocks it) and never force-push it.
- Open the pull request as a draft with the template in `.github/PULL_REQUEST_TEMPLATE.md`. Mark it ready for review when its turn comes. CodeRabbit does not review a draft, so start the first wait of the [CodeRabbit process](#coderabbit-process) when you mark the pull request ready.
- Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `ci:`) for pull request titles and commit messages. Squash merge only.
- The required checks are `Markdown lint`, `Script tests`, `Type check`, `Lint`, `Format`, `Unit tests`, `Integration tests`, `Component tests`, `Coverage` and `End-to-end tests`. The ruleset requires them by name, on a branch that is up to date with `master`: never rename their jobs. Every kind of check is a required check of its own. The Quartermaster adds each check that [D0017](docs/decisions/2026-12-24.md#d0017-every-kind-of-check-is-a-required-check-of-its-own) lists to the ruleset once its job is on `master` and has run, and tells the Commander. Any other check, and any other change to which checks are required, is the Commander's decision.
- Update a branch from `master` by rebasing: `git fetch origin && git rebase origin/master`, then `git push --force-with-lease`. Never merge `master` into a branch and never use plain `--force`.
- The ruleset requires 0 approvals, but `CODEOWNERS` (`* @stimothy`) stands for this rule: the Commander decides whether a pull request from anyone else is valid, and approves it before it merges.
- Dependabot pull requests upgrade dependencies, which is R1. Merge them only on the Commander's instruction.

**Merge gate.** Merge your own pull request only when all of these hold:

- you are acting for the Commander;
- the pull request is not a draft;
- every check passes or is skipped, also one that the ruleset does not require yet;
- every review thread is resolved;
- the review decision is not a change request;
- the branch is up to date with `master`.

`scripts/wait-for-pr.sh <n> ready` confirms the gate, except for the first condition: it prints `ready` when the others hold. Then merge with `gh pr merge <n> --squash`. Never use `--admin`.

**After the merge.** Clean up as the last step:

1. In the main checkout, fast-forward the local `master`: with `git pull --ff-only` when it is on `master`, or with `git fetch origin master:master` when it is on another branch, where a pull would leave `master` behind. Never discard uncommitted changes there. If the fast-forward cannot run cleanly, stop and tell the Commander.
2. Remove the change's worktree with `git worktree remove <path>`.
3. Delete its local branch. `git branch -d` refuses it, because the merge was squashed. First confirm that the pull request is merged and that the branch has no commit that was not in it: `gh pr view <n> --json state,headRefOid` shows `MERGED`, and `git merge-base --is-ancestor <branch> <headRefOid>` succeeds. Then run `git branch -D <branch>`. GitHub deletes the remote branch on merge.

### CodeRabbit process

CodeRabbit is on the free tier and rate-limited. For each PR:

1. After opening the PR, run `scripts/wait-for-pr.sh <n> coderabbit` in the background. It waits up to about 30 minutes for CodeRabbit's first comment. `reviewing` means a review is coming. `rate-limited`, or a timeout, means treat the PR as rate-limited.
2. When rate-limited, CodeRabbit's status check is skipped and does not block the PR. Merge once the merge gate above is met (`scripts/wait-for-pr.sh <n> ready`).
3. A review with no findings is approved by CodeRabbit automatically. With findings, it usually requests changes.
4. Wait until the review has arrived, with `scripts/wait-for-pr.sh <n> checks`: CodeRabbit's own check is pending while it reviews. Then read every thread. Validate each comment critically and never accept it blindly. Fix the valid ones, commit and push. Reply to every thread with the fix and its commit SHA, or with why it was declined.
5. Never resolve CodeRabbit threads yourself. CodeRabbit reads your replies, answers with an emoji or a reply, and resolves a thread itself when it deems it resolved. After replying, wait for that with `scripts/wait-for-pr.sh <n> answered`.
6. A pushback reply from CodeRabbit is a new review round on that thread: validate it again, fix it if valid, and reply. A reply that accepts a declined finding but leaves its thread open counts as a round too: reply again and wait. Go at most 3 rounds per thread. After the third, reply that the thread is being bypassed, resolve it so the merge gate can pass, and tell the Commander.
7. CodeRabbit does not remove its change request on its own. If it is still requesting changes once all its threads are resolved, post a PR comment with exactly `@coderabbitai approve`; a review with no findings is already approved. After posting it, wait with `scripts/wait-for-pr.sh <n> approved`, confirm the merge gate with `scripts/wait-for-pr.sh <n> ready`, then merge.
8. Never request another full review: no `@coderabbitai review` or `@coderabbitai full review`. It does not re-review on push.
