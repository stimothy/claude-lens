---
id: "0017"
title: Roadmap
description: "The milestones in which claude-lens is built, what the first two brought, what each later one brings and has to watch for, and what the tool is not going to do."
createdAt: 2026-12-25T22:33:31Z
updatedAt: 2026-12-26T22:20:40Z
---

# Roadmap

claude-lens is built in eight milestones. Each is a series of small changes that leaves the tool usable. [D0009](../decisions/2026-12-24.md#d0009-build-the-product-in-milestones-from-one-study) records that the Commander, who leads the project, chose to build it this way.

**The first two milestones are built. The other six are planned, in the order below.** Each of them gets a [study](../../.claude/rules/documentation.md#design-studies) of its own before it starts, which settles how it is built. This document says what each is for, and what is already known that its study has to take into account. [Architecture](0001-architecture.md) and the documents that it links describe what exists.

| Milestone | What it brings | State |
| --- | --- | --- |
| [1. Thin slice](#1-thin-slice) | The whole way from a transcript on the disk to a chart on the screen | Built |
| [2. Look, themes and settings](#2-look-themes-and-settings) | The visual design, the logo and a page for the settings | Built |
| [3. A session in depth](#3-a-session-in-depth) | Every call of a session, in charts that zoom together and in a table | Planned |
| [4. Beside Claude](#4-beside-claude) | A start together with a Claude session, and the usage limits | Planned |
| [5. Agents](#5-agents) | The tree of the agents of a session, with the figures of each | Planned |
| [6. Statistics](#6-statistics) | Figures and trends over a project and over everything | Planned |
| [7. Tools and skills](#7-tools-and-skills) | Each tool call and skill call, and what it cost | Planned |
| [8. Data for Claude](#8-data-for-claude) | A cheap way for Claude to read the session data | Planned |

## Where each wish lands

The table lists what the Commander asked for, how much of it exists and which milestone brings the rest.

| Asked for | What exists | The rest comes with |
| --- | --- | --- |
| The context, the cost and the BITE of a session | All three as numbers, and the growth of the BITE and the cost as charts | 3 |
| Models, session ID, project, running time and last activity | All of it | |
| The tokens of each API call, by kind | In the history. The page of a session shows the sums and the last call of the main conversation | 3 |
| Compactions and what they saved | The compactions, in the history | 3 |
| Statistics over a project and over everything | Nothing | 6 |
| Live updates, and which sessions run | All of it | |
| Subagents and their subagents | In the history. The page of a session shows how many there are, and counts their calls | 5 |
| Charts over time, calls and turns, as they grow and for each call | The growth over time | 3 |
| A zoom that all charts share, a slider rail and a reset | Nothing | 3 |
| Sessions whose transcripts are gone | All of it, for what was read before | |
| A professional look with a header, a footer and a logo | All of it: the header, the footer, the logo, the notices and every page have the picked look | |
| Light and dark, color vision and a settings page | All of it | |
| The auto-compact settings | The windows of each model, on the page for the settings | 3 for a line in the chart of the context |
| A server for this computer only, and no calls to the outside | All of it | |
| API errors | In the history | 3 |
| Very long sessions with many agents | Figures and series that the server works out in steps | 3 and 5 for what the pages show |
| A start together with a Claude session that opens the browser once | Nothing | 4 |
| No Claude session is ever disturbed | The tool only reads what Claude Code writes | 4 for the hook |
| A start in the terminal or the background, `open`, `npm link` and a stop from the web app | All of it | |
| Cheap reading for Claude | Nothing | 8 |
| The initial prompt and the recaps | In the history | 3 |
| Tool and skill calls, their cost and how many share an API call | In the history, without a cost | 7 |
| The 5-hour, weekly and Fable limits and their reset | Nothing | 4 |
| Scripts that update prices and models | All of it, in [one script](#the-price-script) | |
| Storybook, and Playwright for whole flows | Both | |
| Claude judges the sessions | Nothing | [Out of scope](#out-of-scope) |

## The milestones

### 1. Thin slice

A command starts a local server. It reads the transcripts of Claude Code into a history of its own and tells the web app about them. The web app lists the sessions and gives each a page with its facts and with two charts, of the BITE and of the cost as they grew. Everything updates by itself. The look was plain on purpose, until the second milestone.

The history already keeps what the later milestones take from the transcripts, although no page shows it yet. Claude Code deletes its transcripts, so a later milestone would otherwise begin with an empty past. [Session store](0009-session-store.md#the-tables) lists what is kept, and [Transcripts](0007-transcripts.md#rows-that-wait-for-a-later-change) names three kinds of rows that are not. By [D0015](../decisions/2026-12-24.md#d0015-the-history-keeps-figures-and-a-few-named-texts), little text is ever kept, so a later wish for more of it would start without a past.

### 2. Look, themes and settings

This milestone gave the tool the look that every later page builds on: the colors in eight sets, a font, named sizes, a header and a footer that stay in view, the notices, and a logo that also stands in the tab of the browser. The Commander picked the look from three drafts ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)). [Web app](0010-web-app.md#the-theme) and [Frame of the web app](0023-frame-of-the-web-app.md) describe it. A calculation holds that the colors of each set [can be told apart](0010-web-app.md#colors-that-can-be-told-apart).

It also brought the [page for the settings](0024-page-for-the-settings.md), which holds the theme and the color vision. The browser alone keeps that choice, and open tabs follow it ([D0139](../decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)). The page shows three things that the tool does not set:

- **The auto-compact window that applies** to each model, by the user's own [settings of Claude Code](0020-settings-of-claude-code.md), which are only read.
- **The size of the context window** of each model, which no row of a transcript holds. It comes from the [catalog of models](0005-pricing.md#the-catalog).
- **The size of the database.** It is small at the present pace, but nothing limits it. [Session store](0009-session-store.md#size-and-time) has measurements.

The tool never writes its own [settings file](0006-database-and-configuration.md#the-settings) so far.

### 3. A session in depth

This milestone shows everything about one session:

- charts of the context, the BITE, the cost and the tokens by kind, both as they grow and for each call, with the auto-compact window as a line in the chart of the context;
- a table of the calls with their models and tokens;
- the compactions with what each saved, and the API errors;
- the initial prompt and the recaps, which [no route shows](0013-session-api.md#what-an-answer-shows-of-a-session) today.

**All charts of a page share one window.** The state of the page holds it: an axis, a start and an end. The axis is time, API calls or turns. Zooming in one chart changes the window, so every other chart follows, and the server then gives finer buckets, down to single calls. A slider rail below the charts is drawn over an overview of the whole session. It moves the window and changes its size, and a button resets it. The zoom and the rail are components of the project and not of the chart library, so that the library [can still be replaced](0010-web-app.md#charts). A value under the pointer, which [D0112](../decisions/2026-12-25.md#d0112-the-page-of-a-session-draws-how-its-bite-and-its-cost-grew-in-two-charts-and-a-table) left out of the first charts, fits here too. That decision speaks of the second milestone for the zoom, the shared window and the cost of each call, but the third is meant.

The [series of the server](0013-session-api.md#over-time) knows only the axis of time so far. Where the calls of an agent stand on the axis of turns is open, as [D0057](../decisions/2026-12-24.md#d0057-a-turn-is-claude-codes-own-turn-and-a-queued-message-starts-none) says.

**Background requests get a line of their own.** Claude Code sends requests that the transcript does not list as calls, such as for a recap, a title or a compaction. [D0029](../decisions/2026-12-24.md#d0029-background-requests-are-a-line-of-their-own) shows them as the difference between Claude Code's own total and the sum of the listed calls. A comparison with real sessions supports this. For the models that only subagents had used, the cost worked out from the calls matched Claude Code's total to a tenth of a cent. For the main conversation, Claude Code's total was 3 to 21 percent higher. The calculation therefore held where every request is listed, and the rest of the difference fits the requests that are not.

Three things have to be settled or checked on the way:

- Question Q0002 in the [questions log](../QUESTIONS.md) asks how the saving of a compaction is worked out. It needs an answer before the milestone starts.
- The row of an API error is [known only from public reports](0007-transcripts.md#failed-calls) and has to be compared with a real one.
- Most tables have [no index for the rows of one agent](0009-session-store.md#querying) yet. The change that first shows such rows adds it with a migration.

### 4. Beside Claude

With this milestone, the tool is there whenever Claude is. It has two parts: a hook that starts the server and opens the browser, and the usage limits.

**The hook must never hold up or disturb a session.** A Claude Code plugin in this repository brings it, as [D0026](../decisions/2026-12-24.md#d0026-a-claude-code-plugin-installs-the-hook) decided. It is a `SessionStart` hook for the start and the resuming of a session, and it keeps to three rules:

- It runs asynchronously, because [a start and a stop can take seconds](0014-command-line.md#how-the-code-is-laid-out).
- It prints nothing, because Claude Code would add its output to the conversation.
- It always ends with success, also when the command `claude-lens` is missing or broken.

Each of these cases needs a test. If no server runs, the hook starts one in the background. If one runs, the hook asks it to open the browser.

**The browser opens only when no page is open.** [D0028](../decisions/2026-12-24.md#d0028-the-browser-opens-when-no-page-is-open) decided this, and that a setting turns it off. Knowing whether a page is open is the hard part:

- [The open streams alone do not tell it](0012-http-server.md#where-the-later-parts-plug-in), because a page can be without one for a moment.
- After its own start, the server has to wait a few seconds, so that pages that were already open can connect again.
- Some browsers put a tab to sleep, or discard it, when it is not used. It can then look like a closed one, and the tool would open a second. This has to be tried in real browsers.

**The usage limits reach only the status line.** Claude Code hands the 5-hour and the weekly limit with their reset times to the command of the status line and to nothing else. [D0027](../decisions/2026-12-24.md#d0027-usage-limits-come-from-the-status-line) therefore adds a command that a status line script passes them to. It also says what is shown for Fable, for which no local source of a limit is known. The study of this milestone looks at everything that Claude Code hands to the status line, to find out whether a Fable limit can be read there like the other two. The pages show each limit with a countdown to its reset.

### 5. Agents

This milestone shows the tree of the agents of a session and of the agents that these started. Each agent and each subtree gets the figures that a session has. It also says what a turn set in motion, which the charts over turns of the third milestone leave out by [D0153](../decisions/2026-12-26.md#d0153-on-the-axis-of-turns-a-call-stands-in-the-turn-that-had-begun-last-before-it): which turn started an agent, and what the agents that a turn started cost ([G0073](../backlog/G0073-nothing-says-what-a-turn-set-in-motion.md)).

The charts and lists have to stay quick with hundreds of agents. The assumed size is a session ten times as large as the largest that was seen. That one had several thousand calls and well over a hundred agents within one day, so the pages have to carry tens of thousands of calls and more than a thousand agents. The server was [measured](0025-figures-of-a-session.md#what-it-costs) with sessions of that many calls and more, and the pages were not. No [set of colors](0010-web-app.md#colors-that-can-be-told-apart) can tell hundreds of agents apart, so they are told apart by more than color.

Agents can start agents of their own, by default three layers deep. An agent below the first layer was seen in one real session, and [its link to its parent](0007-transcripts.md#agents-and-their-parents) is like that of every other agent. The tree holds only the [agents of which a row was read](0009-session-store.md#which-agents-a-session-has-started).

### 6. Statistics

This milestone shows figures and trends for one project, and over all projects and sessions. [Session store](0009-session-store.md) names what such sums have to watch for: the token sums of all sessions [take seconds](0009-session-store.md#querying) with a large history, and a [project](0009-session-store.md#projects) is not stored but worked out.

### 7. Tools and skills

This milestone shows each tool call and each skill call, what it cost, and how many of them came with the same API call. Claude Code reports tokens for a whole API call and not for the tools in it. Question Q0003 in the [questions log](../QUESTIONS.md) asks what a single tool call then costs, and needs an answer before the milestone starts. The history keeps the sizes of the input and of the result of each tool call for this, but not their text.

### 8. Data for Claude

This milestone lets Claude read the session data without spending many tokens on it. The command line gets a compact output for sessions, calls and statistics, and a skill tells Claude how to ask for it. The plugin of the fourth milestone can carry the skill.

### The price script

The script that brings the [catalog of models](0005-pricing.md#the-catalog) up to date belongs to no milestone, because it touches only the folder `scripts` and the catalog. It is built, and [Updating the prices](0019-updating-the-prices.md) explains it. The tool never runs it. Claude does, outside the tool, when a person asks for it: the script reads Claude's pages on prices and models, reports what is different and writes the catalog only when it is told to. Claude checks the result, which goes through a pull request. [D0012](../decisions/2026-12-24.md#d0012-maintenance-scripts-may-be-bash-or-python) lets it be written in Python, and [D0031](../decisions/2026-12-24.md#d0031-ruff-and-coverage-check-the-python-scripts) names the tools that check it. Its checks use the Python that is already on the machine ([D0126](../decisions/2026-12-26.md#d0126-the-checks-of-the-python-scripts-use-the-python-that-is-already-on-the-machine)), `mypy` checks its types ([D0128](../decisions/2026-12-26.md#d0128-mypy-checks-the-types-of-the-python-scripts-as-a-required-check-of-its-own)), and its lint, its format check and its type check are required checks of their own ([D0127](../decisions/2026-12-26.md#d0127-script-lint-and-script-format-are-required-checks-of-their-own)).

## What can be lost until the fourth milestone

Claude Code deletes a transcript 30 days after its last change, unless its setting `cleanupPeriodDays` says otherwise. The server reads only while it runs. What a transcript holds is lost for good when it is deleted before a server has read it, and nothing starts the server by itself before the fourth milestone. Until then, start it more often than the period that `cleanupPeriodDays` sets, which is 30 days when nothing is set. A longer period gives more room, but does not replace the start.

## Ways not taken

These other ways to build the tool were weighed and set aside:

- **A static page without a server**, written by the command. It could not update live, and there would be no history unless somebody ran the command regularly.
- **A desktop app.** It would add a large framework, and the Commander asked for the default browser.
- **OpenTelemetry from Claude Code.** Unlike the transcripts, it is a documented interface. It has to be switched on for every session, however, and tells nothing of the sessions before that. It could still take the place of the transcripts one day.
- **Reading the transcripts on demand, without a database.** This is simpler, but the sessions would vanish with their transcripts.

## Out of scope

The tool is not going to do the following:

- **Judge sessions.** That Claude rates them and suggests improvements is a wish of the Commander for the far future.
- **Be reached from another computer.** There is no deployment and no account, because the server is for the user of this computer only.
- **Be published on npm.** This was not asked for and would be a decision of its own.
- **Change sessions.** It only reads them, and never resumes, edits or deletes one.
- **Show sessions of Claude's cloud or of another computer.** They leave no transcript on this one.
- **Support Windows.** What is known of Claude Code's files was learned on macOS, and nothing was tried on Windows. On Linux, the project's checks run the tool with made-up sessions, but nobody has yet tried it there beside a real Claude Code.
