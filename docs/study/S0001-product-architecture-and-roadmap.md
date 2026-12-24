---
id: "S0001"
title: Product architecture and roadmap
description: "The architecture of claude-lens as a local tool that visualizes Claude Code sessions, the milestones it is built in, and the split of the first series into small changes."
createdAt: 2026-12-24T05:43:10Z
updatedAt: 2026-12-24T05:43:10Z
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

The repository holds documentation, the War Table, the code conventions and one tool, the Markdown linter. There is no code, so nothing has to be migrated. The first series makes these documents untrue, and each change updates the ones it affects:

- [0001 Architecture](../design/0001-architecture.md) is a stub that this work fills.
- [README.md](../../README.md) and [CONTRIBUTING.md](../../CONTRIBUTING.md) say that there is nothing to install, build or run.
- [CLAUDE.md](../../CLAUDE.md) names only the linter's commands and asks for Node.js 22, and `.gitignore` knows no build output, coverage report or `.venv`.
- [0002 Markdown linting](../design/0002-markdown-linting.md) describes the only check there is.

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
- `ingestion` takes facts from `transcripts`, prices them with `pricing` and saves them through the services of `sessions`. No other topic imports it.
- `live` tells connected pages what changed.
- `database` opens SQLite and migrates it. `configuration` reads the tool's settings in one place.
- Later milestones add `statistics`, `usage-limits` and `claude-settings`.

### Reading and following transcripts

The server lists all transcripts when it starts and then follows them. It remembers for each file how far it has read, reads only what was added, and leaves an unfinished last line for the next time. When a file shrinks or is replaced, it reads it again from the start. File system events tell it when to look, and a regular sweep catches what the events miss.

Saving is idempotent: a call is stored under its `message.id`, so reading a file twice, or reading a copy that `/branch` made, never counts a call twice. A row that cannot be understood is counted and shown in the web app, and reading goes on with the next one. The [error convention](../../.claude/rules/code-conventions/general/error-handling.md#never-swallow-an-error) forbids hiding it.

A large import runs in small steps, so that the server keeps answering meanwhile.

### The history

The main conversation is stored as an agent without a parent, so that every call belongs to exactly one agent and the same queries serve a session, an agent and a whole subtree. The following diagram shows the main tables.

```mermaid
erDiagram
    PROJECT ||--o{ SESSION : contains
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
- A `SessionStart` hook for `startup` and `resume` runs `claude-lens` as an asynchronous command. It prints nothing, because Claude Code would add its output to the conversation, and it always ends with success. If the server is not running, it starts it detached.
- The server knows whether a page is open, because every page holds an event connection. After a start it waits a few seconds for pages that were already open to reconnect. Only when none does, it opens the default browser. A setting turns this off.

### The maintenance scripts

The study suggests Python for them. The price script has to read Markdown tables, compare them with the catalog and write JSON, which is error-prone in bash and needs only Python's standard library. The pricing page and the models page are both available as plain Markdown. The script writes the catalog file and prints what changed, and Claude checks the result and opens a pull request.

A `.venv` would live at `scripts/.venv`, ignored by Git, and hold only the tools that check the scripts. Running a script needs no `.venv`. The tools are `ruff` and `coverage`, and the tests use Python's own `unittest`.

### Tests and checks

Vitest runs the unit and integration tests of all packages, and also the stories in a real browser through Storybook's addon. Integration tests use a real SQLite file and a real folder of made-up transcripts. Playwright covers the few whole flows. The coverage mark of 80% is set for each package, so that a well-tested one cannot hide another. No session data of the Commander's is ever used in a test.

CI runs each kind of check as a check of its own, and the ruleset requires each of them: `Type check`, `Lint`, `Format`, `Unit tests`, `Integration tests`, `Component tests`, `Coverage` and `End-to-end tests`, beside the existing `Markdown lint` and `Script tests`. `Coverage` is a check of its own because its mark holds only for a run of all the tests. A check becomes required once its job is on the default branch. A flaky test counts as a failure and is fixed when it shows.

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
3. **A session in depth.** Growing and per-call charts for context, BITE, cost and tokens by kind. The three axes, the shared zoom, the slider rail and reset. The table of calls with their tokens and models, the compactions with their savings, API errors, the initial prompt and the recaps.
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

The changes are numbered in the order they would merge.

1. **Workspace and checks.** The npm workspaces, the build, the TypeScript, lint, format, test and coverage setup, and the checks `Type check`, `Lint`, `Format`, `Unit tests` and `Coverage` in CI. The `server` package starts with the BITE calculation, so that the checks have real code to run on. Updates README, CONTRIBUTING and CLAUDE.md, and adds a design document for the checks. Depends on nothing.
2. **Model catalog.** The file of models with their prices, the dates they apply from and their context windows, and the lookup that gives a call its ratios and base price. A model that is not in the catalog is reported and not guessed. Depends on 1.
3. **Database.** The configuration, the data folder, opening SQLite and the migrations. The server refuses a database that is newer than its code. Adds the check `Integration tests` with the first test that uses a real database. Depends on 1.
4. **Transcript rows.** The function that turns one row into a typed fact, for sessions, calls, failed calls and prompts, with builders for made-up rows for all later tests. Depends on 1.
5. **More transcript rows.** The same for agents and their link to a parent, tool and skill calls, compactions, recaps, titles and Claude Code's own cost totals. Depends on 4.
6. **Following files.** Finding the files, reading what was added, unfinished lines, replaced files, events and the sweep. Depends on 1.
7. **Session store.** The tables, repositories and services of the `sessions` topic. Depends on 3.
8. **Ingestion.** Connects 2, 5, 6 and 7, saves facts so that a repeat changes nothing, marks the running sessions, and reports what changed. Depends on those four.
9. **Server.** The HTTP server with the checks on where a request comes from, health, stop, and serving the built web app. Depends on 3.
10. **Session API and live events.** The session list, one session, its series in buckets, and the event stream. Fills the `contract` package. Depends on 8 and 9.
11. **Command line.** `start`, `start --detached`, `stop`, `status`, `open` and the setup with `npm link`. The command makes a stale or missing build visible. Depends on 9.
12. **Web app frame.** The React app with its eight theme sets and a switch, a plain header and footer, Storybook, and the check `Component tests`, which runs the stories as tests in CI. Depends on 1.
13. **Session list page.** The list with its live updates and the running mark, and the stop button. Depends on 10 and 12.
14. **Session page with one chart.** The facts of a session and a chart of BITE and cost as they grow. Depends on 13.
15. **Whole flow and documentation.** One Playwright test that starts the command of its own worktree by its path, writes made-up rows and sees them appear. Adds the check `End-to-end tests`. Completes [0001 Architecture](../design/0001-architecture.md), moves the roadmap into a design document so that it outlives this study, and removes the study. Depends on 11 and 14.

The following diagram shows which changes wait for which.

```mermaid
flowchart LR
    c1["1 Workspace"] --> c2["2 Catalog"] & c3["3 Database"] & c4["4 Rows"] & c6["6 Following"] & c12["12 Web frame"]
    c4 --> c5["5 More rows"]
    c3 --> c7["7 Store"] & c9["9 Server"]
    c2 & c5 & c6 & c7 --> c8["8 Ingestion"]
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

Each question has a number in this study only. A question marked "first series" has to be answered before the change that waits on it. Versions are the current ones on 2026-12-24.

- **Dependencies and tools**, to be answered as one batch: 1 to 10 for the first series, and 13 for the price script. Question 26 belongs to them if a library is wanted there. Change 1 has to confirm that all of them work with `npm ci --ignore-scripts`.
- **Data, checks and security:** 11, 12 and 14 to 17.
- **The meaning of the figures:** 18 to 24.
- **Look and behavior:** 25 to 27.

The questions are these:

1. **Which Node.js version does the project require?** It decides whether TypeScript runs without a build and whether SQLite is built in. Rank R1, priority P2, first series.
   - **A. Node.js 24 or later (suggested).** Running TypeScript is stable, the built-in SQLite works, and the Commander's machine and CI already use 24. It is supported until April 2028.
   - B. Keep Node.js 22. It is supported only until April 2027, and both features are less mature there.
   - C. Node.js 26, supported until April 2029. The Commander would have to upgrade.
2. **How is the monorepo run?** The choice shapes every package. Rank R3, priority P2, first series.
   - **A. npm workspaces, with Node.js running the TypeScript of the server and the CLI directly (suggested).** Nothing is added, and `npm link` needs no build for the command. TypeScript syntax that needs translation, such as `enum`, is not allowed, so string unions take its place. A later publication on npm would need a build step.
   - B. npm workspaces with a build for every package. It works everywhere, but adds a step before each start and link.
   - C. pnpm or Turborepo. They pay off in larger monorepos, and add a tool.
3. **Which compiler, linter and formatter check the code, and which TypeScript version do they allow?** The conventions ask for a formatter, a linter, sorted imports, explicit types, docblocks and an automatic check of import boundaries. Rank R1, priority P2, first series.
   - **A. ESLint 10 and Prettier 3 with TypeScript 6.0.3 (suggested).** With `typescript-eslint`, `eslint-plugin-boundaries`, `eslint-plugin-jsdoc`, `eslint-plugin-perfectionist` for the import order and `eslint-plugin-react-hooks`, all these conventions are checked. That is eight packages with the compiler, and `typescript-eslint` does not yet allow TypeScript 7, so the compiler stays one major version behind.
   - B. Biome 2.6 with TypeScript 7.1 and `dependency-cruiser` for boundaries. Three packages with the compiler, and much faster. Its rule for explicit types is experimental, and no rule for docblocks was found, so reviewers would have to watch both.
4. **How does the server reach SQLite?** The [queries convention](../../.claude/rules/code-conventions/databases/queries.md) accepts any layer that binds its values. Rank R1, priority P2, first series.
   - **A. `node:sqlite`, built into Node.js (suggested).** No dependency and no native code. It is a release candidate, so small changes are possible, and the repositories have to check each row themselves. It stays behind the repositories and can be replaced there.
   - B. `better-sqlite3`. Mature and quick, but a native package of 28 MB that brings compiled code for each system.
   - C. Drizzle or Kysely on top of either. Typed queries, at the price of another package and its way of doing migrations.
5. **Which HTTP library does the server use?** Rank R1, priority P2, first series.
   - **A. Hono 5 with `@hono/node-server` (suggested).** Two small packages without dependencies of their own, with routing, static files and server-sent events.
   - B. Fastify 5. Mature, with 15 direct dependencies and more than a local tool needs.
   - C. Node's own `http` module. No dependency, but the project writes and maintains routing and file serving itself.
6. **How is data from outside checked?** The [data objects convention](../../.claude/rules/code-conventions/general/data-objects.md) asks for a check of every transcript row, request, API answer and database row. Rank R1, priority P2, first series.
   - **A. Zod 4 (suggested).** One package without dependencies, and short, uniform checks.
   - B. Checks written by hand. No dependency, but much repeated code for a format with many fields.
7. **What does the web app build on, beside React?** Rank R1, priority P2, first series.
   - **A. `react` and `react-dom` 19, `vite` 8 with `@vitejs/plugin-react`, `react-router` 8, `@tanstack/react-query` 5 and the types packages (suggested).** Query keeps and reloads server data, which fits events that only say what changed.
   - B. The same without TanStack Query. One package less, but loading, caching and reloading are written by hand on every page.
   - C. A framework such as Next.js. It brings a server of its own, which would double the backend.
8. **Which chart library draws the charts?** The zoom, the rail and the thinning of data are the project's own in every option. Rank R1, priority P2, first series.
   - **A. Recharts 3 (suggested, and named by the Commander).** It is made of React components, draws SVG that takes the theme's colors directly, and can be tested by its content. It is slow above about 10,000 points, which the buckets prevent. It needs `react-is` beside it.
   - B. uPlot. By far the quickest and smallest. It draws on a canvas, so theming, accessibility, tooltips and React parts are the project's work. Its last release is from March 2025.
   - C. Apache ECharts 6. Quick, with zoom and a slider built in, but configured by one large object outside React, and themed in its own way.
   - D. visx. Building blocks with full control, but every chart is built by hand.
9. **Which tools run the tests and measure coverage?** Rank R1, priority P2, first series.
   - **A. Vitest 5 with `@vitest/coverage-v8`, and Storybook 11 with its Vitest and accessibility addons and `@vitest/browser-playwright` (suggested).** One runner and one coverage tool for everything, and components are tested in a real browser.
   - B. Vitest with React Testing Library and jsdom for components, and Storybook only to look at them. Quicker, but in an imitation of a browser that computes no layout, which charts need.
   - C. Node's own test runner for the server and the CLI, and Vitest for the web app. One runner more to set up, and two coverage tools.
10. **May the project install Playwright and its Chromium browser?** `@playwright/test` is the package, and the browser is a separate download on each machine and in CI. The component tests of 9A need the same browser. Rank R1, priority P2, first series.
    - **A. Yes, Chromium only (suggested).**
    - B. Chromium, Firefox and WebKit. It finds differences between browsers, at three times the download and test time.
    - C. No browser. Then 9B applies, and there are no end-to-end tests.
11. **Where does the tool keep its files, and on which port does it listen?** The place is hard to move later. Rank R3, priority P2, first series.
    - **A. `~/.claude-lens/`, readable only by the user, and a fixed port that a setting can change (suggested).** It is easy to find and to back up.
    - B. The usual folder of each operating system, such as `~/Library/Application Support/`. It follows custom, but is harder to find.
    - C. A folder inside `~/.claude/`. Claude Code cleans up there, and the history could be lost.
12. **How much of the text of a session does the history keep forever?** Transcripts can hold secrets, and Claude Code deletes them after 30 days, while the history does not. Whatever is not kept is lost for good. Rank R1, priority P2, first series.
    - **A. All figures, the initial prompt, titles and recaps, and nothing else (suggested).** It is what the request names. A later feature that needs more starts without a past.
    - B. As A, plus the text of every prompt. Turns become easier to recognize, and more private text is kept.
    - C. As A, plus a compressed copy of every transcript. Nothing is ever lost, at several gigabytes a year for a heavy user, with every secret that passed through a session.
13. **Which tools check the Python scripts?** The scripts run on the standard library alone. Rank R1, priority P3, before the price script.
    - **A. `ruff` and `coverage` in `scripts/.venv`, pinned in a requirements file, with tests on Python's own `unittest` (suggested).** The scripts then meet the same conventions as the rest. The current `coverage` needs Python 3.11, and the machine's `python3` is 3.9, so a newer Python or an older `coverage` is needed.
    - B. Only `unittest`, and no `.venv`. Nothing is added, and formatting, lint and coverage of the scripts go unchecked.
14. **Which checks run in CI, and which are required?** `Markdown lint` is the only one today. Rank R1, priority P2, first series.
    - **A. One new required check, `Code checks`, with types, lint, format, tests and coverage, and from change 15 a second one, `End-to-end tests`, which is not required at first (suggested).** A flaky browser test then cannot block a merge until it has proven itself.
    - B. Both required from the start.
    - C. Several small required checks. Failures are easier to tell apart, but every name is fixed in the ruleset.
15. **How is the local server protected?** Any website open in the browser, and any program on the machine, can send requests to a local port. Rank R1, priority P2, first series.
    - **A. Listen on `127.0.0.1` only, refuse requests whose `Host` or `Origin` is not the tool's own, and allow no cross-origin access (suggested).** Websites are shut out. Other programs and users on the same machine can still read the data.
    - B. As A, plus a secret that is created at each start and handed to the page and the CLI. Other users of the machine are shut out too, but an open page has to be opened anew after a restart, and a typed address does not work.
16. **How is the hook installed in Claude Code?** It changes files outside the project, in the Commander's own configuration. Rank R1, priority P3, before milestone 4.
    - **A. A Claude Code plugin in this repository, installed by the user (suggested).** Claude Code manages it, it can be switched off, and it can carry the skill of milestone 8.
    - B. `claude-lens setup` writes the hook into `~/.claude/settings.json` after showing the change. One command, but the tool edits a file that is not its own.
    - C. The documentation shows the lines to paste. Nothing is changed for the user, and nothing is easy either.
17. **How does the tool tell that a session is running?** Rank R3, priority P2, first series.
    - **A. Read `sessions/<pid>.json`, and check that the process is alive (suggested).** Quick and live, but the file's format is not documented.
    - B. Run `claude agents --json`. This is the documented way, but it starts a process for each look, and it was not tried for this study.
    - C. Judge by recent changes of the transcript. It needs no other file, but a session that waits looks finished.
18. **What counts as a turn?** Turns are an axis of the charts and stored with each call. Rank R3, priority P2, first series.
    - **A. Everything from one prompt to the end of Claude's work on it, whoever sent the prompt, with its source stored (suggested).** Messages from agents and finished background tasks start most of the work in long sessions, and the source lets the charts show only the Commander's own prompts.
    - B. Only prompts of the Commander. One turn can then hold hours of unrelated work.
19. **What is a project when sessions run in worktrees?** Rank R3, priority P2, first series.
    - **A. The repository, with its worktrees counted as part of it (suggested).** The War Table's agents work in worktrees, so their sessions and the main one belong together.
    - B. Each folder in which Claude was started, as Claude Code itself does it. Simple, but one repository appears as many projects.
20. **Does a price change alter the cost of past sessions?** Rank R3, priority P2, first series.
    - **A. No. The catalog keeps the date each price applies from, and a call keeps the price of its day (suggested).** The history then shows what was really paid.
    - B. Yes. All sessions use today's price. Old and new are easier to compare, but BITE already serves that purpose.
21. **How is the saving of a compaction worked out?** Rank R3, priority P3, before milestone 3.
    - **A. The drop in context between the calls before and after it, times the cache read ratio, for each later call up to the next compaction, minus what the compaction itself and the new cache write cost (suggested).** It is the net saving and can be negative at first.
    - B. The same without subtracting the cost. Simpler, but too favorable.
22. **What does a tool call cost, when one API call holds several?** The API reports tokens per call only. Rank R3, priority P4, before milestone 7.
    - **A. Show the cost of the whole API call and how many tool calls share it, and beside it an estimate for each tool from the size of its input and its result (suggested).** The estimate is marked as one.
    - B. Divide the cost of the call evenly. Simple, but it says little about a tool.
23. **How are requests shown that the transcript does not list as calls?** Claude Code's own total was up to a fifth higher than the calls. Rank R4, priority P3, before milestone 3.
    - **A. As a separate line, "background requests", worked out from Claude Code's own total (suggested).** The sum then matches what Claude Code shows.
    - B. Leave them out and say so.
24. **Where do the usage limits come from, and what is shown for Fable?** Claude Code gives the 5-hour and weekly limits only to the status line command, and no local source for a Fable limit was found. Rank R1, because it changes the Commander's own setup, priority P3, before milestone 4.
    - **A. A command `claude-lens record-limits` that a status line script pipes its input into, and for Fable the BITE and cost used in the current week, marked as the tool's own count and not a limit (suggested).** It works for every user, after adding one line to their status line.
    - B. Read the `usage-limits.json` that the Commander's script already writes. It works at once, but only for the Commander.
    - C. Leave out Fable until Claude Code hands over that limit.
25. **What should the tool look like, and what is its logo?** Rank R1, priority P3, before milestone 2.
    - **A. Milestone 2 starts with two or three drafts of the design and the logo in Storybook, and the Commander picks one (suggested).** The first series stays plain and uses only the theme's color sets.
    - B. The Commander names tools whose look they like, and one draft follows them.
26. **How are styles written?** Rank R1, priority P2, first series, for change 12.
    - **A. CSS modules with the theme as CSS custom properties (suggested).** Vite supports them without another package.
    - B. Tailwind CSS. Quicker to write for those who know it, and one more dependency.
    - C. A component library such as Radix or MUI. Dialogs and menus are ready-made, and the look is harder to make the tool's own.
27. **When does the tool open the browser by itself, and when does the server stop?** Rank R4, priority P3, before milestone 4.
    - **A. It opens the browser when a session starts or resumes and no page is open, with a setting to turn this off, and the server runs until it is stopped (suggested).** Someone who closed the page on purpose gets it again with the next session.
    - B. It opens the browser only when the server itself was just started.
    - C. As A, but the server also stops when no session has run for a set time.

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
- The CodeRabbit process, which another change takes over.
- Supporting Windows. The formats were studied on macOS, and the request names no other system. Linux should work but was not tried.
