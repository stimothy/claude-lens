---
id: "0012"
title: HTTP server
description: "How the local server starts and stops, which requests it answers and which it refuses, how it serves the web app, and where the later parts of the tool plug in."
createdAt: 2026-12-24T19:31:29Z
updatedAt: 2026-12-25T00:14:00Z
---

# HTTP server

The tool shows its pages in the browser, so it needs a server on the user's own computer. The server keeps private history, and every page that the user has open in the browser can send requests to it. This document explains how it starts and stops and how it tells its own pages from everything else. The topic `http-server` in `packages/server/src/` holds what answers requests, and the start-up code directly in `src/` connects it with the [configuration and the database](0006-database-and-configuration.md).

No command starts the server yet. Only the tests and [the check of the build](0004-workspace-and-checks.md#the-check-of-the-build) do. It serves the web app, tells [what the history holds](0013-session-api.md), tells its health and can be stopped, and it does not read any transcripts so far.

## The parts

- `runServer` in [run-server.ts](../../packages/server/src/run-server.ts) is the whole life of the server as a program: it reads the configuration, starts the server, waits for the wish to stop and ends the process. It is what the package hands out. The caller passes the home folder in, and nothing in the package asks the system for it, so no test can reach the files of a real user by leaving something out.
- `startServer` in [start-server.ts](../../packages/server/src/start-server.ts) takes the lock, the port and the database, connects the parts, and gives back what stops them again. It prints nothing and never ends the process.
- `createApplication` in [application.ts](../../packages/server/src/http-server/application.ts) puts the checks in front of the routes.
- `NodeHttpServer` in [node-http-server.ts](../../packages/server/src/http-server/node-http-server.ts) ties the application to the HTTP server of Node.js.

The routes are written with Hono, a small library that works with the `Request` and `Response` of the web standard. Its adapter `@hono/node-server` stands only in `NodeHttpServer`. [Import boundaries](0004-workspace-and-checks.md#import-boundaries) keeps the library in the controllers and in this topic, so the services stay free of it.

## The start

The following diagram shows the order of a start. A start that fails gives back everything it has taken.

```mermaid
flowchart TD
    settings["runServer reads the settings"] --> app["startServer reads the built web app and the prices of the models into memory"]
    app --> folder["startServer creates the data folder"]
    folder --> lock{"startServer asks for the lock for up to 3 seconds"}
    lock -->|"another server holds it"| fails["runServer says why and ends the process with code 1"]
    lock -->|"free"| port{"startServer asks the system for the port"}
    port -->|"another program has it"| fails
    port -->|"free"| database{"startServer opens and migrates the database"}
    database -->|"newer than the code, a migration fails, or a table is missing"| fails
    database -->|"ready"| ready["startServer lets the routes answer, and runServer says the address"]
```

The lock and the port come before the database, so a start that cannot have one of them leaves the history as it is. A start can still fail once the database is open: `startServer` prepares its queries then, which SQLite refuses when a table or a column is missing, as in a damaged database. The database is closed before the lock is given back. [One server at a time](0006-database-and-configuration.md#one-server-at-a-time) explains the lock. The server never asks another server or program to stop.

The port is 25367 unless the [settings](0006-database-and-configuration.md#the-settings) name another one. `runServer` also takes a port that holds over the settings. The check of the build passes 0, with which the system gives a free port. A request that arrives after the port is taken and before the routes are ready waits for them.

A missing web app does not stop a start, because the server is going to keep the history also when nobody looks at it. The start then warns, every page answers with the status 503 and says what to do, and the health tells it too.

On macOS, a start was seen to succeed although another program held the same port on all addresses of the computer. Requests to `127.0.0.1` then reached this server.

What the server tells goes to the terminal: the address that it listens on, warnings, and why it cannot start. An error that the user can do something about, such as a taken port, is told in one line. Any other error is told in full.

## Which requests are answered

The server listens on `127.0.0.1`, so no other computer reaches it. A page of any website that the user visits can still send requests to this address, and a website can let its own name lead to it. Before anything else, for every method and path, the server therefore looks at where a request comes from. It refuses with the status 403 and a [fixed text](#the-answers).

```mermaid
flowchart TD
    name{"The server compares the name in the address and in Host"}
    name -->|"127.0.0.1 with its port"| origin{"The server looks at Origin"}
    name -->|"localhost with its port"| opens{"The server looks whether a person opens a page"}
    name -->|"any other name, or two different ones"| refused["The server refuses"]
    opens -->|"yes"| redirect["The server sends the browser on to 127.0.0.1"]
    opens -->|"no"| says["The server refuses and says to use 127.0.0.1"]
    origin -->|"a different site"| refused
    origin -->|"its own address, or none"| site{"The server looks at Sec-Fetch-Site"}
    site -->|"same-origin, none, or not sent"| answers["The server answers"]
    site -->|"another site"| link{"The server looks whether a link opens a page"}
    link -->|"yes"| answers
    link -->|"no"| refused
```

- **The name.** The server's only name is `127.0.0.1` with its port, compared without regard to case. The name of a website that leads to this computer is refused. When a request names a server in its address too, that name has to be the same.
- **`localhost`.** A person may type this name, so a request that opens a page is sent on to the same path under `127.0.0.1`. The page then always has the same address, and the browser finds what it has kept for it, such as the choice of theme. The browser is told not to remember this, because another program may use the port later. Every other request under this name is refused.
- **`Origin`.** A browser sends it with every request of a page that is not a plain reading one. It has to be exactly the address of the server.
- **`Sec-Fetch-Site`.** A browser says with it how far the page that asks is from the server. Only the server's own pages and what the user opens directly are answered.
- **A link to a page.** A link on another site may open a page of the web app, as with any website. It is a `GET` request by which the browser opens a page in a tab, outside `/api`. The other site sees nothing of the page. The path is compared as the routes see it, so an address that hides `/api` in escapes does not pass.
- **Neither header.** A program that is no browser, such as `curl` or the command line of the tool, sends neither of the two. It is answered.

### Changes

**A `GET` request never changes anything.** The links that are let in depend on this, and nothing but the review checks it.

Every request with another method than `GET` and `HEAD` has to say that its content is JSON, with the header `Content-Type: application/json`, also when it has no body. Otherwise it is refused with the status 415. A page of another site can send this header only after its browser has asked the server for permission, which the server refuses. A change is therefore safe also from a browser that leaves the other headers out.

### What the checks do not keep out

- **Other programs and other users of the same computer** can read from the server and stop it. The address `127.0.0.1` belongs to all of them, and the server asks for no secret.
- **A port that is forwarded under another number** is refused, because the browser then names a port that is not the server's.
- **An editor that shows pages in a frame** shows nothing, because no page may show the web app in a frame.
- **A computer on which only the name `localhost` reaches the server** cannot be used, because the browser is sent on to `127.0.0.1`.

### Limits and errors

All headers of a request have to arrive within 5 seconds and the whole request within 10, and the headers may hold 16 KB, which is the default of Node.js. An answer may take as long as it needs. A body may hold 64 KB.

When a route fails, the answer says only that something went wrong. The terminal in which the server runs gets the error, without anything that could quote a session.

### What is logged of an error

The message of an error can quote a row of a transcript, a value that was to be saved or the text of the settings file. The terminal can be read by others, and its output is easily copied into a report. An error is therefore closed before it is written: only the following is left of it.

| Part | What is written |
| --- | --- |
| Class | The name of the class that made the error. The name that the error says of itself is a text that anybody can set |
| Code | The name that the thrower gives the failure, such as `ENOSPC`, if it passes [the guard for names](0007-transcripts.md#what-leaves-a-row) |
| An error of SQLite | Also its number and the fixed words that SQLite has for that number |
| Message | Only when the class stands in the list `QUIET_ERRORS`, and otherwise `<withheld>` |
| Places | The file and the line of each frame of the stack. The name of the function is written when it passes the guard |
| Causes | At most three, each closed in the same way by its own class. A last line says when there are more |

**The function never throws**, because the error that it was given would then be lost. A part that cannot be read, such as an error whose message throws another error when it is asked for, is written as `<withheld>`.

**The list** stands in [error-disclosure.ts](../../packages/server/src/error-disclosure.ts), in the start-up code, and there is no other. It names the ten classes whose messages are made only of the tool's own files, settings, port and versions, of places in a file and of the fixed words of SQLite. A cause is judged by its own class. So when the settings file is no JSON, the message that names the file is shown, and that of the JSON parser below it, which quotes the file, is not.

**The places** are taken from the stack, which begins with the message. They are used only when that message can be cut off exactly, because a line of it can look like a frame. Otherwise one `<withheld>` stands for all of them.

The topic `disclosure` holds the function that does this and imports no other topic. The start-up code gives it the list, and hands the result to `createApplication` and to the [ingestion](0011-ingestion.md#the-status), whose status shows part of the same. Not everything goes through it yet: an error that ends a start is [told in full](#the-start), and so is one that nothing catches.

### The answers

Besides the page, the files of the web app and the data of a route, the server answers with the following. A route under `/api` answers in JSON. The types `ErrorAnswer` and `StopAnswer` in `packages/contract` describe the answers in JSON below. The routes of the sessions [have some of their own](0013-session-api.md#the-routes).

| Status | When | What it says |
| --- | --- | --- |
| 202 | The server agrees to stop | `{"stopping":true}` |
| 302 | A page is opened under `localhost` | Nothing. The header `Location` holds the same address under `127.0.0.1` |
| 400 | The address of the request cannot be read | Nothing |
| 403 | The request comes from elsewhere | `This address answers only its own pages.` |
| 403 | A request under `localhost` that opens no page | `Use http://127.0.0.1:<port> instead of localhost.` |
| 404 | An unknown path under `/api` or `/assets/`, or a method that a path does not have | `{"error":"not-found"}` |
| 413 | The body is larger than 64 KB | `{"error":"too-large"}` |
| 415 | A change does not say that it is JSON | `{"error":"json-only"}` |
| 500 | A route failed | `{"error":"internal-error"}` |
| 503 | A page or a file is asked for, and the web app is not built | `The web app is not built. Run npm run build, and start claude-lens again.` |

Node.js itself answers some requests before the server sees them: with 400 one that it cannot read or that names no host, with 408 one that takes too long, with 417 one that expects something unknown of the server, and with 431 one with too large headers. A request to pass a connection on, with the method `CONNECT`, gets no answer at all. These answers have neither a body nor the headers below.

Every other answer carries these headers:

| Header | Value | Why |
| --- | --- | --- |
| `Content-Security-Policy` | For the page [its own policy](#the-web-app), and for everything else `default-src 'none'; frame-ancestors 'none'` | The page loads nothing from outside, any other answer loads nothing at all if it is opened as a page, and no page shows either in a frame |
| `Cache-Control` | `no-store`, and for a file in `/assets/` `public, max-age=31536000, immutable` | The history does not end up in the files that the browser keeps, and a new build shows at once |
| `X-Content-Type-Options` | `nosniff` | The browser takes the type of the content as it is told and does not guess |
| `Referrer-Policy` | `same-origin` | A link to another site does not tell it the address of the page, which can name a session |
| `Cross-Origin-Resource-Policy` | `same-origin` | The browser hands the answer to no page of another site, even if a request of such a page were answered |
| `Cross-Origin-Opener-Policy` | `same-origin` | A page of another site that opened this one, or was opened by it, keeps no hold on its window |

An answer with a body also has a `Content-Type`, and Node.js adds what the connection needs, such as `Date` and `Content-Length`. The server never sends a header that lets another site read an answer, such as `Access-Control-Allow-Origin`.

## The web app

At the start, the server reads the whole build of the web app into memory, about 450 KB. A build that is made while the server runs therefore does not mix with the old one: the new one shows after a restart. The web app counts as there only when every file that its page names was read, so a build that was cut short counts as missing.

- **The policy.** The page holds its [content security policy](0010-web-app.md#nothing-from-outside). The server reads it from there, adds `frame-ancestors 'none'` and sends it as a header.
- **The paths.** A file of the build is sent as it is. An unknown path under `/api` or `/assets/` answers with the status 404. Every other path answers with the page, because the web app itself knows its pages and shows one for an address that it does not know.
- **What the browser keeps.** The name of a file in `/assets/` changes with its content, so the browser may keep it for a year. It keeps nothing else, as [the headers](#the-answers) say.

## Health and stop

`GET /api/health` tells that the server is ready to answer. A program that finds the port taken can ask it whether claude-lens runs there. The type `ServerHealth` in `packages/contract` describes the answer:

| Field | What it says |
| --- | --- |
| `name` | Always `claude-lens` |
| `build` | A short hash over the built files of the server and the web app, which tells two builds apart. It is `null` when the server does not run from a build |
| `startedAt` | When the server started |
| `processId` | The ID of its process |
| `webApp` | `ready`, or `missing` when there is no whole build of the web app |

`POST /api/stop` asks the server to stop. It answers with the status 202 before the stop begins. The signals `SIGINT`, `SIGTERM` and `SIGHUP` do the same. The first is what Ctrl and C sends, and the last comes when the terminal is closed. No other signal is handled. The following diagram shows a stop.

```mermaid
sequenceDiagram
    actor User
    participant Run as runServer
    participant Server as startServer's stop
    participant Http as NodeHttpServer
    participant Data as Database and lock
    User->>Run: asks for a stop, by request or signal
    Run->>Run: starts the limit of 10 seconds
    Run->>Server: stops the server
    Server->>Http: takes no new connection
    Http-->>Server: open requests have ended, or are cut after 2 seconds
    Server->>Data: closes the database
    Server->>Data: frees the lock
    Server-->>Run: has stopped
    Run-->>User: ends the process with code 0
```

- **The limit.** A stop that takes longer than 10 seconds is given up, and the process ends with code 1. The limit is a timer, which cannot interrupt a step that holds the only thread of the process, such as a wait for the database. The stop then takes as long as that step.
- **A second wish to stop.** A signal that comes more than 500 milliseconds after the first one ends the process at once, with code 1. Any other one counts as the same wish and changes nothing, because one action of a person can arrive as two signals about a millisecond apart. Pressing Ctrl and C once does so when the server runs through `npx`, and so does closing a terminal that runs zsh. Only signals count here: the first signal after a stop that was asked for by request changes nothing. The time of a signal is the moment at which the server hears it, so a step that holds the thread for more than 500 milliseconds between the two signals of one action would make two wishes of them. No step does so today.
- **A stop during the start** lets the step end that is running. What was taken is then given back in the same order, and the process ends with code 0. When that step fails by itself, such as the wait for a lock that another server keeps, the error is told as at any other start, and the code is 1.
- **An error that nothing catches** ends the process with code 1, as Node.js does by itself.

However the process ends, the system frees the lock and the port, and SQLite recovers the database at the next start.

## Where the later parts plug in

- **The API of a topic.** The one of the [sessions](0013-session-api.md) is the first. The topic gets a controller that returns its routes, and `startServer` adds them to the mounts of `createApplication` with a path below `/api`. They then stand behind all checks. The controller answers what the web app needs in types of `packages/contract`, and imports nothing of this topic for the checks.
- **A lasting answer**, such as a stream of events, has to end when the stop begins. Otherwise it holds the stop up until it is cut after 2 seconds.
- **The [ingestion](0011-ingestion.md).** `startServer` starts it once the database is open. At a stop, its `stop` is called and its `run` is awaited before the database closes.
- **The command line.** It calls `runServer` with the user's home folder. It learns from the health whether a server runs, never from the lock. A server can be used as soon as its health answers.

## How it is tested

The checks on a request are a function of their own, `verdictOn`, whose unit tests go through every header and every way in. The tests of the application send requests through the routes without a network. The integration tests use real servers. Each one takes a port that the system gives and has a home folder of its own, and a test that would take the port of the tool fails.

The 2 seconds, the 10 seconds and the wait for the lock are parameters, and the time between two signals comes from a clock that a test sets, so that no test waits for them. Other tests hold the figures that the server uses. [The check of the build](0004-workspace-and-checks.md#the-check-of-the-build) starts the built server as a process of its own.

Not tested are Windows, browsers other than Chromium, and a second user of the same computer. The rules above were compared with what Chromium sends, but no test opens the served web app in a browser.
