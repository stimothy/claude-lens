---
id: "S0001"
title: Product architecture and roadmap
description: "The architecture of claude-lens as a local tool that visualizes Claude Code sessions, the milestones it is built in, and the split of the first series into small changes."
createdAt: 2026-12-24T05:43:10Z
updatedAt: 2026-12-24T18:37:23Z
---

# Product architecture and roadmap

## Request

The Commander wants claude-lens to become a tool that runs on their own computer, beside Claude Code, and shows what their sessions do and cost. It reads the session data that Claude Code writes locally, keeps a history of it, and shows it live in a web app with charts. It is a TypeScript monorepo with a backend, a React frontend and a command line program.

This study settles the architecture of the whole product once, and lays out the milestones it is built in. Each milestone becomes a series with a study of its own. The study also splits the first series, a thin slice from a transcript on disk to a chart on the screen, into small changes.

These points are decided and are not reopened here:

- The backend, the frontend and the CLI are in TypeScript. React, Storybook, Playwright where end-to-end tests are needed, and SQLite are given. Maintenance scripts may be in bash or Python.
- The command is `claude-lens`, and `npm link` puts it on the path.
- **BITE**, the Base Input Token Equivalent, is the primary figure. Each API call's tokens are weighted by their price relative to the model's base input price and added up. The cost of a call is its BITE multiplied by that base price.
- The tool runs on localhost only and calls nothing outside. The scripts that update prices and models live in the repository, are run by Claude, and may read Claude's documentation.
- The tool never holds up or breaks a Claude session.
- Claude judging the sessions is out of scope. Claude reading the session data cheaply is in scope.

The decisions that settle the questions of this study are listed under [Questions](#questions), and the approach below follows them.

## Current state

### The repository

This section describes the repository as it was before the first series began. The repository holds documentation, the War Table, the code conventions, the Markdown linter and one shell script with its tests, which waits for the checks and reviews of a pull request. There is no code of the tool itself, so nothing has to be migrated. The first series makes these documents untrue, and each change updates the ones it affects:

- [0001 Architecture](../design/0001-architecture.md) is a stub that this work fills.
- [README.md](../../README.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) say that there is nothing to install, build or run.
- [CLAUDE.md](../../CLAUDE.md) names only the commands of the linter and of the script tests and asks for Node.js 22, and `.gitignore` knows no build output, coverage report or `.venv`.
- [0002 Markdown linting](../design/0002-markdown-linting.md) describes the only linter there is.

The code conventions shape much of what follows, and the approach says where.

### What Claude Code leaves on disk

These facts come from the real files of a small sample of sessions and from Claude Code's documentation. All of Claude Code's files lie under `~/.claude/`, or under `CLAUDE_CONFIG_DIR` when that is set.

- **Transcripts.** A session is one file, `projects/<project>/<session-id>.jsonl`, with one JSON object per line. The project name is the working directory with every special character replaced, so the real path has to be read from the `cwd` field of the rows. Claude Code calls the format internal and changes it between versions, so the parser must survive rows and fields it does not know.
- **API calls.** One call is written as several rows, one per content block, and each repeats the full token usage. Adding up rows roughly doubles the numbers, so calls are identified by `message.id`. The usage splits into uncached input, output, cache reads, and cache writes for 5 minutes and for 1 hour. The rows are not in the order of their timestamps.
- **Failed calls.** Claude Code also writes a row for each request it sends. A request without an answer failed, was aborted or is still running. The sample held no row that describes an API error, so that format is known only from public bug reports.
- **Agents.** Each subagent has a transcript of its own in `<session-id>/subagents/`, and a small file that names its type, its depth and the tool call that started it. That tool call links it to its parent. Agents can nest three layers deep by default, though the sample held only one layer.
- **Compactions.** A marker row gives the trigger and the tokens before and after. Its "after" figure leaves out the system prompt and the tools, so the real saving has to be read from the calls on both sides.
- **Text.** The initial prompt, the recaps, the generated and custom titles and the summaries after a compaction are all rows of the transcript.
- **Running sessions.** `sessions/<pid>.json` exists while a session runs and says whether it is busy. The documented interface for the same facts is the command `claude agents --json`.
- **Retention.** Claude Code deletes a transcript 30 days after its last change, unless `cleanupPeriodDays` says otherwise. What the tool has not kept by then is lost for good.
- **Settings.** The auto-compact window is in the settings files, for all models or per model, and can be overridden by an environment variable or a flag. No transcript row holds the context window's size.
- **Usage limits.** Claude Code hands the 5-hour and weekly limits, with their reset times, only to the status line command. The Commander's own status line script saves them to `usage-limits.json`. No local source for a Fable limit was found.

### Prices and BITE

The ratios below were read from [Claude's pricing page](https://platform.claude.com/docs/en/about-claude/pricing) on 2026-12-24.

| Token | Ratio to the base input price |
| --- | --- |
| Uncached input | 1 |
| Output, thinking included | 5 |
| Cache write, 5 minutes | 1.25 |
| Cache write, 1 hour | 2 |
| Cache read, Fable 5.2 and 5.1 | 0.025 |
| Cache read, Opus 5.6 and 5.5, Sonnet 5.6 and 5.5 | 0.05 |
| Cache read, all other models | 0.1 |

The cache read ratio of 0.1 that was named when BITE was agreed is too high for the models in use today. The agreed definition, a token's price relative to the base price, still holds, so the ratio has to come from a catalog per model and not from a constant.

Fast mode and US-only processing raise the base price and leave the ratios alone. So does the higher price that Haiku 5.5 charges for a prompt above 100,000 tokens. BITE therefore stays comparable, and only the cost changes. Web searches cost money but no tokens, so they are part of the cost and not of BITE.

Computed this way, the cost of the models that only subagents used matched Claude Code's own totals to a tenth of a cent. For the main conversation the calls add up to less than Claude Code's total, which was 3 to 21 percent higher. Recaps, prompt suggestions, titles and compactions are requests that the transcript does not list as calls.

### Scale

The largest session seen held several thousand calls and well over a hundred agents within one day. At that rate a year brings between one and two million calls, which should take a few hundred megabytes in SQLite. Reading several hundred megabytes of transcripts took a few seconds, so the first import is quick. The study assumes sessions ten times larger than the largest seen.

## Approach

### The parts

One local server process owns the database and does all the reading. The web app and the CLI are its clients. The following diagram shows how data moves between them.

```mermaid
flowchart LR
    claude["Claude Code"] -->|writes| files[("~/.claude: transcripts, sessions, settings")]
    claude -->|"SessionStart hook"| cli["claude-lens CLI"]
    cli -->|"starts, stops, asks"| server
    files -->|"read only"| server["claude-lens server"]
    server <--> database[("SQLite history")]
    server -->|"API and live events"| web["Web app in the browser"]
```

The tool never writes to Claude Code's files. The hook is installed through a Claude Code plugin in this repository, which the user installs. A Claude session does not depend on the tool in any way: its only touch point is a background hook that ends successfully whatever happens.

### The monorepo

| Path | What it holds | May import |
| --- | --- | --- |
| `packages/contract` | The plain types of what the API sends and accepts | Nothing |
| `packages/server` | The backend | `contract` |
| `packages/web` | The React app and its stories | `contract` |
| `packages/cli` | The `claude-lens` command | `contract`, and the server's public way in, to start it |
| `end-to-end` | Playwright tests of whole flows | Nothing; it runs the real command |
| `scripts` | Maintenance scripts that Claude runs, in Python | Nothing |

[Architecture](../../.claude/rules/code-conventions/general/architecture.md#reach-the-backend-from-the-frontend-through-its-api) lets the frontend and the backend share only plain data types. So `contract` holds types and no code, and each side checks what it receives itself.

The packages are npm workspaces, and every package is built before it runs. The TypeScript compiler turns the contract, the server and the CLI into JavaScript, and Vite builds the web app. The `claude-lens` command runs the built JavaScript, so `npm link` puts a working command on the path only after a build, and every update needs one again.

A build that is older than its source runs old code without a sign of it, so the command makes a stale or missing build visible. The linked checkout is the installed tool: whatever it holds runs once it is built. The server therefore refuses a database that is newer than its code.

### The server's topics

The [directories convention](../../.claude/rules/code-conventions/general/directories.md) asks for topics, and [architecture](../../.claude/rules/code-conventions/general/architecture.md) for layers inside each topic and imports that never form a circle. Start-up code connects these topics:

- `pricing` holds the model catalog and the BITE calculation.
- `transcripts` finds Claude Code's files, follows them as they grow and turns rows into typed facts. Reading the files sits behind a port, because their format belongs to someone else.
- `sessions` holds sessions, agents, turns, calls, tool calls and compactions, with their repositories, their services and their part of the API.
- `ingestion` takes facts from `transcripts` and saves them through the services of `sessions`. It prices nothing, because D0052 has the cost of a call worked out when it is asked for. No other topic imports it.
- `live` tells connected pages what changed.
- `http-server` holds the shared parts of the HTTP server: the checks on where a request comes from, health, stop and serving the built web app. Start-up code mounts each topic's controllers on it.
- `database` opens SQLite and migrates it. `configuration` reads the tool's settings in one place.
- Later milestones add `statistics`, `usage-limits` and `claude-settings`.

### Reading and following transcripts

The server lists all transcripts when it starts and then follows them. It remembers for each file how far it has read, reads only what was added, and leaves an unfinished last line for the next time. When a file shrinks or is replaced, it reads it again from the start, and a file that Claude Code moved goes on where it was. On macOS, file system events tell it when to look. A regular sweep catches what the events miss and works alone on Linux and Windows, as D0059 decided.

Saving is idempotent: a call is stored under its `message.id`, so reading a file twice, or reading a copy that `/branch` made, never counts a call twice. A row that cannot be understood is counted and shown in the web app, and reading goes on with the next one. The [error convention](../../.claude/rules/code-conventions/general/error-handling.md#never-swallow-an-error) forbids hiding it.

A large import runs in small steps, so that the server keeps answering meanwhile.

### The history

The main conversation is stored as an agent without a parent, so that every call belongs to exactly one agent and the same queries serve a session, an agent and a whole subtree. The following diagram shows the main tables. A project has no table: it is derived from what a session stores, as D0052 decided.

```mermaid
erDiagram
    SESSION ||--|{ AGENT : "runs in"
    AGENT |o--o{ AGENT : starts
    AGENT ||--o{ TURN : has
    TURN ||--o{ API_CALL : needs
    API_CALL ||--o{ TOOL_CALL : asks
    AGENT ||--o{ COMPACTION : has
    SESSION ||--o{ RECAP : has
```

A call keeps its model, times, stop reason, error and the token counts by kind. It also keeps everything else its price depends on: the speed, the place of processing, the service tier and the number of web searches. Its BITE, its base price and its cost are derived from these and from the catalog, and are worked out again when the catalog changes. The catalog dates each price and each ratio, so a new price leaves earlier calls alone, while a corrected or late entry also corrects the past. A tool call keeps its name, its skill if any, and the sizes of its input and result, but not their text.

### What the stored facts mean

- **A turn** runs from the prompt that starts it to the end of Claude's work on it, whoever sent the prompt, and the source of the prompt is stored. In the main conversation it is the turn that Claude Code itself marks, so a notification that arrives during a turn and the summary after a compaction belong to the running one. An agent's transcript carries no turn marks. There the first prompt and each later message from its parent start a turn.
- **A project** is the repository, with the worktrees under its `.claude/worktrees/` counted as part of it. It is worked out from the session's own rows and never by asking Git, because most worktree folders are gone by the time their history is read. The session keeps its start folder, its worktree and its branch, so the grouping can be worked out again.
- **A running session** is one whose file `sessions/<pid>.json` names a live process. This is worked out when it is asked for and never stored, so a stopped server leaves no session marked as running. A marker that cannot be read shows the session as unknown.

Transcripts vanish after 30 days, so the first series already stores all these facts, though it shows only a few. A later milestone would otherwise start with an empty past. While a transcript still exists, a newer version of the parser can read it again and fill in what an older version left out.

### The API and live updates

The API is JSON over HTTP under `/api`. The server answers it, sends live events, and serves the built web app from the same address, so no cross-origin access is needed.

Live updates use server-sent events. They only flow from the server to the page, the browser reconnects by itself, and they need no library. An event says which session changed, at most once a second for each, and the page then asks for what it shows. A missed event therefore never leaves wrong numbers behind. WebSockets were set aside because nothing needs to flow the other way: stopping the server is an ordinary request.

Charts ask for a series with an axis, a window and a number of points. The server groups the calls in that window into that many buckets, each with its sum, its highest value and its running total. A chart so draws at most about 1,000 points whatever the length of the session, and zooming in loads finer buckets down to single calls.

### The charts

All charts of a page share one window, held in the state of the page: an axis (time, API calls or turns), a start and an end. Zooming in one chart changes the window, so every chart follows. One slider rail under the charts, drawn over an overview of the whole session, moves the window and changes its size, and a button resets it. The rail and the zoom are components of the project and not of the chart library.

This makes the choice of the library small. Recharts draws a line of 1,000 points in about 24 ms and one of 100,000 in about 264 ms, by a competitor's benchmark. With bucketed data, only the first figure matters.

### The web app

- **Theme.** [Theming](../../.claude/rules/code-conventions/web-apps/theming.md) asks for one shared theme, light and dark, each with a default, protan, deutan and tritan set. All eight are sets of CSS custom properties, chosen by two attributes on the page. The first series defines all eight, because every component takes its colors from them. Charts also tell series apart by shape, dash or label, never by color alone.
- **Components.** Each reusable component has a story, and its stories are its component tests, as the Commander suggested.
- **No outside content.** Fonts and icons ship with the app, and a content security policy forbids the page every other address.

### Starting, opening and stopping

- `claude-lens start` runs the server in the terminal, and `claude-lens start --detached` runs it in the background with its output in a log file. `claude-lens stop`, `status` and `open` do what they say. The web app has a stop button.
- Only one server runs at a time. It binds a fixed port on `127.0.0.1`, and a second start finds the first one and says so.
- A `SessionStart` hook for `startup` and `resume` runs `claude-lens` as an asynchronous command. It prints nothing, because Claude Code would add its output to the conversation, and it always ends with success. If the server is not running, it starts it detached. If it is running, it asks it to open the browser, which the server does only when no page is open.
- The server knows whether a page is open, because every page holds an event connection. When a session starts or resumes and no page is open, it opens the default browser. Right after its own start it first waits a few seconds for pages that were already open to reconnect. A setting turns the opening off.
- The server runs until it is stopped. It does not stop by itself when no session runs.

### The maintenance scripts

The study suggests Python for them. The price script has to read Markdown tables, compare them with the catalog and write JSON, which is error-prone in bash and needs only Python's standard library. The pricing page and the models page are both available as plain Markdown. The script writes the catalog file in the layout that [Pricing](../design/0005-pricing.md#the-rules-of-the-file) asks for, and prints what changed, and Claude checks the result and opens a pull request.

A `.venv` would live at `scripts/.venv`, ignored by Git, and hold only the tools that check the scripts. Running a script needs no `.venv`. The tools are `ruff` and `coverage`, and the tests use Python's own `unittest`.

### Tests and checks

Vitest runs the unit and integration tests of all packages, and also the stories in a real browser through Storybook's addon. Integration tests use a real SQLite file and a real folder of made-up transcripts. Playwright covers the few whole flows. The coverage mark of 80% is set for each package, so that a well-tested one cannot hide another. No session data of the Commander's is ever used in a test.

CI runs each kind of check as a check of its own, and the ruleset requires each of them: `Type check`, `Lint`, `Format`, `Unit tests`, `Integration tests`, `Component tests`, `Coverage` and `End-to-end tests`, beside the existing `Markdown lint` and `Script tests`. No test runs twice: each test check records its own coverage, and `Coverage` adds the reports up and holds the mark without running a test. While unit tests are the only tests, `Unit tests` holds the mark and there is no `Coverage` check. A check becomes required once its job is on the default branch. A flaky test counts as a failure and is fixed when it shows.

### Alternatives set aside

- **No server, only files:** the CLI could write a static page. It could not update live, and it could not keep a history without someone running it.
- **A desktop app:** it would add a large framework, and the Commander asked for the default browser.
- **OpenTelemetry from Claude Code:** it is a documented interface, unlike the transcripts. But it has to be switched on for every session, and it reports nothing about sessions from before that. It can still replace the transcript reader behind its port one day.
- **Reading transcripts on demand, without a database:** it is simpler, but sessions vanish after 30 days.

## Changes

### Roadmap

Each milestone is a series that leaves the tool usable. They are listed in the suggested order.

1. **Thin slice.** The monorepo, reading transcripts, the history, the API with live updates, a session list, one chart, and the CLI. The history stores everything the later milestones need.
2. **Look, themes and settings.** The visual design, the logo in the header and the browser tab, the final header and footer, and the settings page with the theme and color vision. It shows the auto-compact settings and context windows that apply. It comes early because every later page builds on it.
3. **A session in depth.** Growing and per-call charts for context, BITE, cost and tokens by kind. The three axes, the shared zoom, the slider rail and reset. The table of calls with their tokens and models, the compactions with their savings, API errors, the initial prompt and the recaps. A separate line shows the background requests that the transcript does not list as calls, worked out from Claude Code's own total.
4. **Beside Claude.** The hook that starts the server, opening the browser only when no page is open, and the 5-hour, weekly and Fable limits with a countdown to their reset.
5. **Agents.** The tree of agents and their agents, the same figures for each agent and each subtree, and charts and lists that stay quick with hundreds of agents.
6. **Statistics.** Figures and trends for one project, and over all projects and sessions.
7. **Tools and skills.** Each tool and skill call, what it cost, and how many landed in the same API call.
8. **Data for Claude.** Compact output of the CLI for sessions, calls and statistics, and a skill that tells Claude how to ask for it.

**The price script** fits in one pull request and needs no study. It can be built at any time after change 2 below, and beside any milestone, because it touches only `scripts` and the catalog file.

The following table shows where each part of the request lands. "First" stands for the first series.

| Asked for | Where |
| --- | --- |
| Context window size, session cost, BITE | First as numbers and one chart, 3 in full |
| Models, session ID, project, running time, last activity | First |
| Tokens of each API call, by kind | First in the history, 3 on screen |
| Compactions and what they saved | First in the history, 3 on screen |
| Statistics over a project and over everything | 6 |
| Live updates, sessions that are running | First |
| Subagents and their subagents | First in the history, 5 on screen |
| Charts over time, calls and turns; growing and per call | First with one chart, 3 in full |
| Shared zoom, slider rail, reset | 3 |
| Sessions that are gone from the transcripts | First |
| Professional look, header, footer, logo | First as a plain frame, 2 in full |
| Light and dark, color vision, settings page | First as theme sets with a switch, 2 in full |
| Auto-compact settings | 2, and as a line in the context chart in 3 |
| Localhost only, no outside calls | First |
| API errors | First in the history, 3 on screen |
| Very long sessions with many agents | First in the data design, 3 and 5 on screen |
| Start with a Claude session, open the browser once | 4 |
| Never disturb a Claude session | First by design, 4 for the hook |
| Stop from the web app; start in the terminal or detached; open from the terminal; `npm link` | First |
| Cheap reading for Claude | 8 |
| Initial prompt and recap | First in the history, 3 on screen |
| Tool and skill calls, their cost, calls per API call | First in the history, 7 on screen |
| Limits and their reset | 4 |
| Price and model scripts | A pull request of its own |
| Storybook, Playwright | First |
| Claude judging sessions | Out of scope |

### The first series

The changes are numbered in the order they would merge. Every change updates the documents it makes untrue in its own pull request, the [architecture document](../design/0001-architecture.md) first.

1. **Workspace and checks.** The npm workspaces, the build, the TypeScript, lint, format, test and coverage setup, and the checks `Type check`, `Lint`, `Format` and `Unit tests` in CI, where `Unit tests` holds the coverage mark. The `server` package starts with the BITE calculation, so that the checks have real code to run on. Updates README, CONTRIBUTING and CLAUDE.md, adds a design document for the checks, and writes the architecture document for what it builds. Depends on nothing.
2. **Model catalog.** The file of models with their prices, the dates they apply from and their context windows, and the lookup that gives a call its ratios and base price. A model that is not in the catalog is reported and not guessed. Depends on 1.
3. **Database.** The configuration, the data folder, opening SQLite and the migrations. The server refuses a database that is newer than its code. Adds the check `Integration tests` with the first test that uses a real database, and the check `Coverage`, which adds up the coverage that each test check recorded. Lifts the linter's refusal of integration test files, and adds a rule that only an integration test opens a real database. Needs the package `@types/node`. Depends on 1.
4. **Transcript rows.** The function that turns one row into a typed fact, for sessions, calls, failed calls and prompts, with builders for made-up rows for all later tests. Depends on 1.
5. **More transcript rows.** The same for agents and their link to a parent, tool and skill calls, compactions, recaps, titles and Claude Code's own cost totals. Depends on 4.
6. **Following files.** Finding the files, reading what was added, unfinished lines, replaced files, events and the sweep. Depends on 1.
7. **Session store.** The tables, repositories and services of the `sessions` topic. Depends on 3.
8. **Ingestion.** Connects 2, 5, 6 and 7, saves facts so that a repeat changes nothing, and reports what changed. Depends on those four.
9. **Server.** The HTTP server with the checks on where a request comes from, health, stop, and serving the built web app, as the topic `http-server`. A step of an existing check loads the built server, because the tests do not run what is built. Depends on 3.
10. **Session API and live events.** The session list, one session, its series in buckets, and the event stream. The API works out which sessions are running when it is asked. Fills the `contract` package, and settles how packages reach each other's source for the checks and in which order they build. Depends on 8 and 9.
11. **Command line.** `start`, `start --detached`, `stop`, `status`, `open` and the setup with `npm link`. The command makes a stale or missing build visible. Depends on 9.
12. **Web app frame.** The React app with its eight theme sets and a switch, a plain header and footer, Storybook, and the check `Component tests`, which runs the stories as tests in CI. Depends on 1.
13. **Session list page.** The list with its live updates and the running mark, and the stop button. Depends on 10 and 12.
14. **Session page with one chart.** The facts of a session and a chart of BITE and cost as they grow. Depends on 13.
15. **Whole flow and documentation.** One Playwright test that starts the command of its own worktree by its path, writes made-up rows and sees them appear. Adds the check `End-to-end tests`. Moves the roadmap into a design document so that it outlives this study, and removes the study. Depends on 11 and 14.

Two changes were added while the series was built, and change 8 is built in two pull requests: first the turning of rows into sections, then the service that follows the files and saves. After change 12, a change of its own makes the frame hold in a window 320 pixels wide, has a check hold every story to it, and adds the script that starts Storybook's interface. Between changes 7 and 8, a change of its own adds a second migration with the tables for the facts that change 5 reads, and decides who owns the calls of a copied transcript. It depends on 5 and 7, and change 8 depends on it.

The following diagram shows which changes wait for which.

```mermaid
flowchart LR
    c1["1 Workspace"] --> c2["2 Catalog"] & c3["3 Database"] & c4["4 Rows"] & c6["6 Following"] & c12["12 Web frame"]
    c4 --> c5["5 More rows"]
    c3 --> c7["7 Store"] & c9["9 Server"]
    c5 & c7 --> c7b["Second migration"]
    c2 & c6 & c7b --> c8["8 Ingestion"]
    c8 & c9 --> c10["10 API"]
    c9 --> c11["11 CLI"]
    c10 & c12 --> c13["13 List page"]
    c13 --> c14["14 Chart"]
    c11 & c14 --> c15["15 Whole flow"]
```

These changes can be built at the same time, because they touch different folders:

- after change 1: 2, 3, 4, 6 and 12;
- after 3 and 4: 5, 7 and 9, beside 12;
- after 7 and 9: 8 and 11;
- change 10 beside 11, and change 13 beside 11.

Every change that adds a dependency also changes `package-lock.json`. Such changes can be built together but have to be rebased one after the other.

## Questions

The study raised 27 questions, numbered here as they were when it was written. All but two are settled, and the table links the decision that settles each.

| Question | What it asked | Settled by |
| --- | --- | --- |
| 1, 3 to 10 and 26 | The runtime, the tools and the packages of the first series | [D0013](../decisions/2026-12-24.md#d0013-the-runtime-tools-and-packages-of-the-first-series) |
| 2 | How the monorepo is run | [D0019](../decisions/2026-12-24.md#d0019-every-package-is-built) |
| 11 | Where the tool keeps its files, and its port | [D0014](../decisions/2026-12-24.md#d0014-the-tool-keeps-its-files-in-a-folder-of-its-own) |
| 12 | How much text of a session the history keeps | [D0015](../decisions/2026-12-24.md#d0015-the-history-keeps-figures-and-a-few-named-texts) |
| 13 | Which tools check the Python scripts | [D0031](../decisions/2026-12-24.md#d0031-ruff-and-coverage-check-the-python-scripts) |
| 14 | Which checks run in CI, and which are required | [D0017](../decisions/2026-12-24.md#d0017-every-kind-of-check-is-a-required-check-of-its-own) |
| 15 | How the local server is protected | [D0016](../decisions/2026-12-24.md#d0016-the-local-server-answers-only-its-own-pages) |
| 16 | How the hook is installed in Claude Code | [D0026](../decisions/2026-12-24.md#d0026-a-claude-code-plugin-installs-the-hook) |
| 17 | How the tool tells that a session is running | [D0020](../decisions/2026-12-24.md#d0020-a-session-is-running-while-its-marker-file-names-a-live-process) |
| 18 | What counts as a turn | [D0057](../decisions/2026-12-24.md#d0057-a-turn-is-claude-codes-own-turn-and-a-queued-message-starts-none), which replaced D0021 |
| 19 | What a project is when sessions run in worktrees | [D0022](../decisions/2026-12-24.md#d0022-a-project-is-the-repository-with-its-worktrees) |
| 20 | Whether a price change alters the cost of past sessions | [D0023](../decisions/2026-12-24.md#d0023-a-price-change-leaves-past-sessions-alone) |
| 23 | How requests are shown that the transcript does not list | [D0029](../decisions/2026-12-24.md#d0029-background-requests-are-a-line-of-their-own) |
| 24 | Where the usage limits come from | [D0027](../decisions/2026-12-24.md#d0027-usage-limits-come-from-the-status-line) |
| 25 | What the tool looks like, and its logo | [D0030](../decisions/2026-12-24.md#d0030-the-commander-picks-the-look-from-drafts) |
| 27 | When the tool opens the browser, and when the server stops | [D0028](../decisions/2026-12-24.md#d0028-the-browser-opens-when-no-page-is-open) |

The first change needed further decisions, which the [ledger of 2026-12-24](../decisions/2026-12-24.md) records as D0033 to D0044. The model catalog needed D0045 and D0046. The database needed D0047 to D0049. The transcript rows needed D0050 and D0051. The session store needed D0052 to D0054, and D0055 replaced D0051. The other kinds of rows needed D0056, and D0057 replaced D0021. The following of files needed D0058 and D0059. The frame of the web app needed D0060 to D0062. D0063 records the Commander's answer on the data folder. The second migration needed D0064 to D0066, and D0067 and D0068 record the Commander's answers on the description of an agent and on removed text. D0069 records the Commander's wish for a web app that works on narrow screens, D0070 the answer on Storybook's interface, and D0071 the check that holds every story to both widths. The first part of the ingestion needed D0072 to D0074. D0075 records that no check refuses slow work inside a test. The service of the ingestion needed D0076 and D0077.

Two questions are open. Neither blocks the first series.

- [Q0002](../questions/Q0002-saving-of-a-compaction.md), question 21: how the saving of a compaction is worked out. Rank R3, priority P3, before the third milestone.
- [Q0003](../questions/Q0003-cost-of-a-tool-call.md), question 22: what a tool call costs when one API call holds several. Rank R3, priority P4, before the seventh milestone.

## Risks and out of scope

### Risks

- **The transcript format can change with any release of Claude Code.** The reader sits behind a port, skips and counts what it does not know, and the web app shows that count. Rows that are read wrongly can be read again for 30 days.
- **Parts of the format were not seen.** The sample covers 7 days and the versions 2.1.351 to 2.1.358. It held no API error, no agent below the first layer and no fast mode. Changes 4 and 5 have to treat these as assumptions, and should be checked against real rows as soon as some appear.
- **Data is lost while the server does not run.** A session that starts and is deleted without the tool ever running in those 30 days is gone. Until milestone 4 starts the server by itself, the Commander has to start it now and then, or raise `cleanupPeriodDays`.
- **The hook touches every Claude session.** It has to be asynchronous, silent and successful even when `claude-lens` is missing or broken. Milestone 4 needs tests for each of these cases.
- **A wrong price makes every cost wrong.** The BITE calculation is checked against Claude Code's own totals, which matched for subagents. The catalog has to name its source and date.
- **Many open pages can block each other.** A browser allows about six connections to one address over HTTP/1.1, and each page holds one for its events. Change 13 has to decide how pages share one if that limit is met.
- **A sleeping browser tab can look like a closed page.** Some browsers discard tabs that are not used, and the tool would then open a second one. Milestone 4 has to try this.
- **The database can grow without end.** It is small at the present pace. Its size belongs on the settings page.
- **Many dependencies arrive at once.** Dependabot's pull requests wait for the Commander, so their number grows with this work.

### Out of scope

- Claude judging sessions and suggesting improvements, which the Commander placed in the far future.
- Any deployment, account, or access from another machine, because the tool runs on localhost only.
- Publishing the tool on npm, which was not asked for and would be a decision of its own.
- Changing, resuming or deleting Claude's sessions. The tool only reads them.
- Sessions that run in Claude's cloud or on another computer, because they leave no transcript on this one.
- The CodeRabbit process, which another change has taken over.
- Supporting Windows. The formats were studied on macOS, and the request names no other system. Linux should work but was not tried.
