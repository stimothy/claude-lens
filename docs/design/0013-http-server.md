---
id: "0013"
title: HTTP server
description: "How the local server starts and stops, which requests it answers and which it refuses, how it serves the web app, and where the later parts of the tool plug in."
createdAt: 2026-12-24T19:31:29Z
updatedAt: 2026-12-24T19:31:29Z
---

# HTTP server

The tool shows its pages in the browser, so it needs a server on the user's own computer. The server keeps private history, and every page that the user has open in the browser can send requests to it. This document explains how it starts and stops and how it tells its own pages from everything else. The topic `http-server` in `packages/server/src/` holds what answers requests, and the start-up code directly in `src/` connects it with the [configuration and the database](0006-database-and-configuration.md).

No command starts the server yet. Only the tests and [the check of the build](0004-workspace-and-checks.md#the-check-of-the-build) do. It serves the web app, tells its health and can be stopped, and it does not read any transcripts so far.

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
    settings["runServer reads the settings"] --> app["startServer reads the built web app into memory"]
    app --> folder["startServer creates the data folder"]
    folder --> lock{"startServer asks for the lock for up to 3 seconds"}
    lock -->|"another server holds it"| fails["runServer says why and ends the process with code 1"]
    lock -->|"free"| port{"startServer asks the system for the port"}
    port -->|"another program has it"| fails
    port -->|"free"| database{"startServer opens and migrates the database"}
    database -->|"newer than the code, or a migration fails"| fails
    database -->|"ready"| ready["startServer lets the routes answer, and runServer says the address"]
```

The lock and the port come before the database, so a start that cannot have one of them leaves the history as it is. [One server at a time](0006-database-and-configuration.md#one-server-at-a-time) explains the lock. The server never asks another server or program to stop.

The port is 25367 unless the [settings](0006-database-and-configuration.md#the-settings) name another one. `runServer` also takes a port that holds over the settings. The check of the build passes 0, with which the system gives a free port. A request that arrives after the port is taken and before the routes are ready waits for them.

A missing web app does not stop a start, because the server is going to keep the history also when nobody looks at it. The start then warns, every page answers with the status 503 and says what to do, and the health tells it too.

An error that the user can do something about, such as a taken port, is told in one line. Any other error is told in full.

## Which requests are answered

The server listens on `127.0.0.1`, so no other computer reaches it. A page of any website that the user visits can still send requests to this address, and a website can let its own name lead to it. Before anything else, for every method and path, the server therefore looks at where a request comes from. It refuses with the status 403 and a fixed text.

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

All headers of a request have to arrive within 5 seconds and the whole request within 10, and the headers may hold 16 KB, which is the default of Node.js. An answer may take as long as it needs. A body may hold 64 KB, and a larger one is refused with the status 413.

When a route fails, the answer says only that something went wrong, because the message of an error can name a path of the user. The error itself goes to the terminal in which the server runs.

Every answer of the application forbids the browser to guess the type of the content and to tell another site the address of the page, and is not kept by the browser unless the route says otherwise. An answer that is no page also has a policy that allows nothing. The answers that Node.js gives by itself to a request that it cannot read, or that takes too long, have no such headers. They have no body either.

## The web app

At the start, the server reads the whole build of the web app into memory, about 320 KB. A build that is made while the server runs therefore does not mix with the old one: the new one shows after a restart. The web app counts as there only when every file that its page names was read, so a build that was cut short counts as missing.

- **The policy.** The page holds its [content security policy](0010-web-app.md#nothing-from-outside). The server reads it from there, adds `frame-ancestors 'none'` and sends it as a header.
- **The paths.** A file of the build is sent as it is. An unknown path under `/api` or `/assets/` answers with the status 404. Every other path answers with the page, because the web app itself knows its pages and shows one for an address that it does not know.
- **What the browser keeps.** The name of a file in `/assets/` changes with its content, so the browser may keep it for a year. It keeps nothing else.

## Health and stop

`GET /api/health` tells that the server is ready to answer. A program that finds the port taken can ask it whether claude-lens runs there:

| Field | What it says |
| --- | --- |
| `name` | Always `claude-lens` |
| `build` | A short hash over the built files of the server and the web app, which tells two builds apart. It is `null` when the server does not run from a build |
| `startedAt` | When the server started |
| `processId` | The ID of its process |
| `webApp` | `ready`, or `missing` when there is no whole build of the web app |

`POST /api/stop` asks the server to stop. It answers with the status 202 before the stop begins. The signals `SIGINT`, `SIGTERM` and `SIGHUP` do the same. The first is what Ctrl and C sends, and the last comes when the terminal is closed. The following diagram shows a stop.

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
- **A second signal** ends the process at once, with code 1.
- **A stop during the start** lets the step end that is running. What was taken is then given back in the same order, and the process ends with code 0.
- **An error that nothing catches** ends the process with code 1, as Node.js does by itself.

However the process ends, the system frees the lock and the port, and SQLite recovers the database at the next start.

## Where the later parts plug in

- **The API of a topic.** The topic gets a controller that returns its routes, and `startServer` adds them to the mounts of `createApplication` with a path below `/api`. They then stand behind all checks. The controller answers what the web app needs in types made for sharing, and imports nothing of this topic for the checks.
- **A lasting answer**, such as a stream of events, has to end when the stop begins. Otherwise it holds the stop up until it is cut after 2 seconds.
- **The [ingestion](0011-ingestion.md).** `startServer` starts it once the database is open. At a stop, its `stop` is called and its `run` is awaited before the database closes.
- **The command line.** It calls `runServer` with the user's home folder. It learns from the health whether a server runs, never from the lock. A server can be used as soon as its health answers.

## How it is tested

The checks on a request are a function of their own, `verdictOn`, whose unit tests go through every header and every way in. The tests of the application send requests through the routes without a network. The integration tests use real servers. Each one takes a port that the system gives and has a home folder of its own, and a test that would take the port of the tool fails.

The 2 seconds, the 10 seconds and the wait for the lock are parameters, so that no test waits for them. [The check of the build](0004-workspace-and-checks.md#the-check-of-the-build) starts the built server as a process of its own.

Not tested are Windows, browsers other than Chromium, and a second user of the same computer. The rules above were compared with what Chromium sends, but no test opens the served web app in a browser.
