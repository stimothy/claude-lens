---
id: "0001"
title: Architecture
description: "What the project is, the parts it is made of and how they fit together. Start here."
createdAt: 2026-12-22T21:14:21Z
updatedAt: 2026-12-26T19:55:30Z
---

# Architecture

claude-lens is a tool that runs on your own computer, beside Claude Code, and shows what your sessions do and cost, live and as a history. It is built in milestones, and the first two of them are done.

This document describes only what is built. The [Roadmap](0017-roadmap.md) says what comes next, and each part joins this document with the change that builds it.

## The parts

The code is a TypeScript monorepo, in which every folder in `packages/` is a package of its own. There are four. The server and the web app never import each other. What passes between them through the API is described by types that both may import from a third package. The fourth is the command with which the user starts the server.

`packages/contract` holds these types, such as what the server tells about a session and how it answers when something is wrong. It holds nothing else, no value and no code that runs, and imports nothing. The web app checks every answer of the server against these types.

`packages/server` is the backend. It is an HTTP server that serves the web app to the user's own browser, tells what the history holds of the sessions and when that changes, tells what Claude Code's settings say of auto-compact, tells its health and can be stopped. While it runs, it follows the files in which Claude Code keeps its sessions, reads their rows, turns these into what the history keeps and saves that in the database. It also holds the prices of Claude's models and works out what an API call costs. It holds no command itself.

`packages/cli` is the command `claude-lens`. It starts the server in the terminal or in the background, stops it, tells whether it runs and opens its page in the browser. In the terminal, it runs the code of the server in its own process. In the background, the server gets a process of its own and writes to a log file. To stop it, to ask for its state and to open its page, the command finds the running one through a small file that the server writes, and talks to it through its API. [Command line](0014-command-line.md) explains it.

`packages/web` is the web app. It lists the sessions of the history and shows what is known of each on a page of its own, in a frame whose header and footer stay in view, with a logo and a theme that the user can switch. A page of its own says what the two main figures mean, and another one holds the choice of the look and shows the windows of each model and the size of the history. The colors, the font, the sizes and the pieces that all pages share, such as the button, each stand in one place. The pages of the sessions update by themselves. Every page says how the reading goes and when it has lost the server, and the user can stop the server from it. The page of a session draws how its BITE and its cost grew. Its code is divided into topics like that of the server, without layers, and only its topics `api` and `live` reach the server, which they do through ports: one asks, and the other listens to the events. It loads nothing from the internet, and the built page forbids it. [Web app](0010-web-app.md) explains it, [Frame of the web app](0023-frame-of-the-web-app.md) what stands around its pages, [Session pages](0016-session-pages.md) and [Page for the settings](0024-page-for-the-settings.md) what its pages show, and [Live updates](0015-live-updates.md) how it learns of changes.

Beside the packages, the folder `end-to-end/` holds the [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow). They use the tool from the outside, as a person does: they start the built command and open its pages in a browser, and they import nothing of the packages.

[Workspace and checks](0004-workspace-and-checks.md) explains how the packages are built and tested.

## How the server is organized

The code of the server is divided first by topic and then by layer. The linter enforces both, and [Import boundaries](0004-workspace-and-checks.md#import-boundaries) gives the exact rules.

A **topic** is what a piece of code is about, and each has a folder of its own in `packages/server/src/`. A topic uses another one only through what that topic hands out on purpose, and topics never depend on each other in a circle.

Inside a topic, code that answers requests, applies the rules of the product or stores data belongs to a **layer**. Each layer uses the one below it: a controller answers a request and calls a service, a service applies the rules and calls a repository, and only a repository reaches the stored data. Code that does none of this, such as a plain calculation, belongs to no layer, and every layer may use it.

There are ten topics so far:

- `claude-settings` tells what the user's settings file of Claude Code says of auto-compact, and how large the files of the history are. It takes a few settings from that file by name and nothing else. It has a controller and a service, and takes the models from `pricing`.
- `configuration` works out where the tool keeps its files and reads the settings of the user. It has no layers.
- `database` opens the SQLite database, copies it before it brings its tables up to date, and lets only one server at a time use it. It is the layer below the repositories.
- `disclosure` says what may be shown and logged of an error and of a name that comes from elsewhere, so that neither quotes a session. It has no layers, and it knows no other topic.
- `http-server` answers requests: it refuses those that do not come from the user's own pages and programs, serves the web app and holds what every controller needs. The types of its answers stand in `packages/contract`. It has controllers, and no service yet.
- `ingestion` runs the reading: it has `transcripts` follow the files, turns their rows into what `sessions` keeps and has that saved. It is the only topic that knows both the rows and what the history keeps of them. It has a service and a controller that tells the pages how the reading goes, and the rest of it only calculates.
- `live` tells the open pages at once that something has changed, and that they should ask for it. It has a controller and no other layer, because it keeps nothing. Of `sessions` and `transcripts` it takes only types, among them the ports for the running sessions and for the clock.
- `pricing` works out what an API call costs. It has no layers, because it only calculates, from the call it is given and from a catalog that is part of the code.
- `sessions` keeps the history of the sessions and tells the pages about them. It has all layers, and takes from `pricing` what a call costs.
- `transcripts` follows the files of the sessions and turns a row of them into a fact. It also reads which sessions run now. `sessions` owns the port for this, and `transcripts` imports `sessions` for its type alone. It has no layers, because it only reads and saves nothing. From `pricing` it takes the type that splits the tokens of a call by what they are billed as.

The files directly in `packages/server/src/` belong to no topic. They are the start-up code, which creates the parts, connects them, and ends them in order. It also holds the one place through which the server writes to the terminal or to its log.

## The local server

The server listens on an address that only the user's own computer reaches. Every page that is open in the browser could still send requests to it, so it looks at where a request comes from before it does anything else, and answers only its own pages, programs that are no browser, and links that open a page. Only one server at a time can use the history, whatever its version. While it runs, a file beside the history says where it is found. What it writes to the terminal or to its log quotes nothing of a session, not even in an error. [HTTP server](0012-http-server.md) explains the start, the stop, these checks and what is written.

## What a session leaves behind

Claude Code writes the main conversation of a session as a file of JSON rows, its transcript, and every agent of the session has a transcript of its own. These files belong to Claude Code, so the tool only ever reads them. The topic `transcripts` finds them, notices what is added and hands on each complete line. On macOS it does so at once, through the events of the file system, and elsewhere with a regular sweep through the files. What reaches the file system and the clock sits behind ports.

The same topic turns one such row into a **fact**: a small typed object that says, for example, which call was answered and which tools it asked for, what a tool gave back, which prompt came in, where the conversation was compacted or what the session has cost by Claude Code's own count. Among the facts is also the link between an agent and the one that started it, which the topic also reads from the text of the small file beside the transcript of an agent. The format of the rows belongs to Claude Code and changes between its versions. A row or a field that the topic does not know is therefore reported and never guessed. A fact carries figures and names, and of the texts of a session only its titles, its recaps and that of a prompt of the first turn. Of the prompts, the history keeps the text of the initial one alone. The small file of an agent adds one more text, the few words that say what the agent is for.

[Following transcripts](0008-following-transcripts.md) describes how the files are read, and [Transcripts](0007-transcripts.md) the rows, the facts and what happens to a row that cannot be read.

## Where the history is kept

The tool keeps its history in an SQLite database in a folder of its own in the user's home folder, which only the user can read. On Windows the folder keeps the access that Windows gives it. The server refuses a database that a newer version of the tool has changed. Before it changes the tables of a history that is in use, it copies the database, and it keeps the newest two copies. [Database and configuration](0006-database-and-configuration.md) explains all of this, and how the tables change over time.

The topic `sessions` saves what was read into tables. They hold the sessions, their agents and what started each, the turns, the messages, the calls with their tool calls, the requests and errors, the compactions, the titles and recaps, the worktrees and what Claude Code itself says a session has cost. They also hold how far each transcript was read and what was not understood in it. Everything is stored under a key that stays the same, so reading a transcript twice counts nothing twice. A row that was copied into a branched session is saved for the session that it was copied from, and a row that leaves its agent open is never taken for one of the main conversation. The topic knows nothing of the format of the transcripts, and `transcripts` knows nothing of the tables. [Session store](0009-session-store.md) explains the tables and the rules of saving.

The topic `ingestion` stands between the two, and runs for as long as the server does. It takes the lines that were added to a transcript and makes of them what is saved in one go, together with the place that the reading has reached. It counts the turns of an agent, which has no numbers for them, goes on counting those of a main conversation after a rewind, and counts what was not understood. It remembers no content of a file, so a reading can stop at any line and go on later with the same result, apart from [a few rare cases](0011-ingestion.md#from-a-step-to-a-section).

When something fails, it holds up as little as it can. A row that cannot be read is counted, a transcript that cannot be saved is set aside, and when the database cannot be used, the reading pauses and tries again. Its status tells whether it has caught up and what went wrong, without quoting a session. [Ingestion](0011-ingestion.md) explains which row becomes what, the failures and the status.

## What a call costs

The topic `pricing` works out two figures for one API call. Its **BITE**, the Base Input Token Equivalent, weights each token by its price relative to the model's base input price, which makes calls comparable whatever their model. Its cost is the BITE multiplied by that base price. The prices come from a catalog of Claude's models that is part of the code and dates each price, so that a call gets the price of its own time. A call whose price the catalog does not know is reported and never guessed. [Pricing](0005-pricing.md) explains the figures, the catalog and the lookup.

The tool never looks a price up. A script in `scripts/`, which Claude runs when a person asks for it, compares the catalog with Claude's documentation and brings it up to date. It is no part of the tool. [Updating the prices](0019-updating-the-prices.md) explains it.

## What the pages are told

The server answers three questions about the history: which sessions there are, what one of them has done and used, and how that grew over time. It also tells how the reading goes and whether it knows of something in a session that the history lacks. An open page listens to a stream of events, each of which says only what has changed, and asks again for that. It prices the calls when it is asked and remembers those of the sessions that were asked for last, so after a saving it reads only what has changed. Whether a session runs now, it reads from the small files that Claude Code writes for its running programs. No answer holds a text of a session but its title. [Session API](0013-session-api.md) explains the routes, the events and what a page has to keep to, and [Figures of a session](0025-figures-of-a-session.md) how the figures are worked out.

The server also tells the auto-compact window of each model, by what the user has set in Claude Code, and how large the history is. The settings file of Claude Code can hold secrets, so the server takes only the settings for this from it and hands on no text of it. [Settings of Claude Code](0020-settings-of-claude-code.md) explains what is read, what follows from it and what stays unknown.
