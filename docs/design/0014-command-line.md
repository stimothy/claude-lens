---
id: "0014"
title: Command line
description: "How the command claude-lens starts the server in the terminal or in the background with a log, finds the one that runs, tells its status, opens its page and stops it, how it is set up and updated, and how it notices an old or a missing build."
createdAt: 2026-12-25T03:34:06Z
updatedAt: 2026-12-26T10:56:31Z
---

# Command line

The command `claude-lens` starts the [server](0012-http-server.md) on the user's own computer, stops it, tells how it is and opens its page. It is the package `packages/cli`. This document explains what each command does, how it finds the server that runs, and how the command is set up and notices that its build is old.

## The commands

| Command | What it does | Code 0 | Code 1 |
| --- | --- | --- | --- |
| `claude-lens start` | Runs the server in this terminal until it is stopped | The server was stopped | It already runs, cannot start, failed, or did not [stop in order](0012-http-server.md#health-and-stop) |
| `claude-lens start --detached` | Starts the server [in the background](#in-the-background) and waits until it answers | It runs, also when it did before | It cannot start, or it still starts after 30 seconds |
| `claude-lens stop` | Stops the server and waits until it has ended | It has stopped, or did not run | It does not answer, or did not stop in time |
| `claude-lens status` | Tells whether the server runs, and where | It runs and answers | It does not |
| `claude-lens open` | [Opens the page](#opening-the-page) of the server in the browser | The page was opened | No server answers, it has no web app, or the browser could not be opened |

`claude-lens --help` shows the usage, and so do `-h` and `claude-lens help`. After a command, as in `claude-lens start -h`, `--help` and `-h` show the same usage and the command does nothing else, unless another option is refused first, such as one that does not exist or a `--port` followed by no value or by `-1`. The tool shows it too when it is used in a wrong way, and then ends with code 2. A code of 2 therefore always means that the command itself was wrong. Results go to the standard output, and warnings and refusals to the standard error. A command whose output nobody reads any more still does its work, and ends with the same code. An error that nobody foresaw is written in [the closed form of the server](0012-http-server.md#what-is-logged-of-an-error), which quotes nothing of a session.

### Starting

`start` runs the server in its own process, with nothing in between, so Ctrl and C reaches the server and [stops it in order](0012-http-server.md#health-and-stop). From then on, the server alone writes to the terminal.

`start --port <port>` holds over the [setting](0006-database-and-configuration.md#the-settings) for this one start, and passes the same check. With 0, the system chooses a free port. A port that is missing or negative is refused in the same words as any other outside the allowed range. The other commands find the server on whatever port it listens.

A start is refused when the server already answers. When its process is there but silent, the start goes on, because only [the lock on the data folder](0006-database-and-configuration.md#one-server-at-a-time) decides whether another server may run. It waits for one that is just ending, and refuses in words when it is not freed.

### In the background

`start --detached` starts the server in a process of its own, which goes on when the command has ended and when the terminal is closed. `--port` works as for a start in the terminal. The program of this process is [detached-server.ts](../../packages/cli/src/detached-server.ts). It runs the same server, and only what it writes goes to [the log](#the-log) and not to a terminal. The following diagram shows how the command learns how the start went.

```mermaid
flowchart TD
    first{"The command looks for the running server"} -->|"it answers"| already["The command says that it already runs: code 0"]
    first -->|"none, or it is silent"| begin["The command creates the data folder, opens the log and starts the process"]
    begin --> wait{"The command waits for up to 30 seconds"}
    wait -->|"server.json names the process, and its health matches twice"| runs["The command tells the address, the process ID and the log: code 0"]
    wait -->|"neither within 30 seconds"| still["The command says that the server still starts: code 1"]
    wait -->|"the process has ended"| again{"The command looks once more for a running server"}
    again -->|"one answers"| already
    again -->|"none, or it is silent"| refused["The command shows what the process wrote to the log: code 1"]
```

- **The process** has no input, works in the data folder, so that it holds no other folder or disk busy, and leads a session of its own on macOS and Linux. Ctrl and C or the end of the terminal therefore do not reach it. On Windows it gets a console of its own, whose window is hidden.
- **While it waits, the command asks only the process that it has started.** As long as `server.json` names another one, no request is sent.
- **A refusal reads as in the terminal**, because the words are those that the server wrote, without the head of each entry of the log. When another server is there but silent, the command adds this. In every case it says that the process has ended, and names the log. When the log holds no word of the process, such as when the disk is full, the command says so, and that a start in the terminal may show the reason.
- **Warnings of the start** are shown too, such as that of a setting that is not known, and so is the line that says where [a copy of the history](0006-database-and-configuration.md#the-copy-before-a-migration) is. The first answer of the server can arrive a moment before it has written them. The command therefore waits for a second answer, before which [they are written](0012-http-server.md#what-the-server-writes). Only then does the server count as running, and one that ends after its first answer is told like a refusal.
- **Two starts at the same time** are no failure. The lock refuses one of the servers, its command looks once more, finds the other server and says that it already runs. When that one does not answer yet, because it copies or migrates the database, the command says so with code 1.
- **A start that takes longer than 30 seconds** goes on. The command names its process, and `status` tells when it is ready. The first start after an update can take this long, because the server says and answers nothing while it copies and migrates the database. The copy alone takes about 17 seconds for a history of 700 MB. Let it finish: until then, `stop` finds a server that does not answer.
- **A log that cannot be opened** keeps the server from being started, because nobody would hear what it has to say.

### The log

A server in the background writes to the file `server.log` in the [data folder](0006-database-and-configuration.md#the-data-folder), which only the user may read. The following is an entry:

```text
2026-12-24T19:20:00.000Z [4711] claude-lens listens on http://127.0.0.1:25367
```

The time is in UTC. The number is the process ID, so the entries of two servers can be told apart. An entry can have more lines, such as the places of an error, and only its first line has this head.

**What may stand in the log is what may stand on the terminal.** The server writes everything through [its one place](0012-http-server.md#what-the-server-writes), which decides what is shown of an error. `LogFile` in [log-file.ts](../../packages/cli/src/background/log-file.ts) only takes the place of the two outputs of the process. It adds the head and keeps the log small. An entry that cannot be written is dropped, as on the terminal.

**The log holds at most 1 MB.** Before an entry would not fit any more, the log is copied to `server.log.1`, over the older copy, and emptied. An entry that is larger than a whole log is dropped. The size is that of the file at that moment, also when something else has written to it. The file is emptied and not renamed, because the process has it open as its output as well. This is how the words of Node.js itself get there when it fails, such as when it runs out of memory or cannot load the program. They are the only ones without a head, and they do not look at the limit.

Two servers of two starts at the same time can both empty the log, and the second can then replace the older copy with a short one. Entries are lost then, and nothing guards against it.

### Opening the page

`open` prints the address of the running server and opens it in the browser that the user has chosen for the system. It opens an address only after the server there has [proved to be the one of this user](#finding-the-running-server). It starts no server, and says how to start one instead. When the web app is not built, it opens nothing and says what to do, because the page would only say the same. It also says when the server runs another build than the one on the disk.

The page is opened by a program of the system: `open` on macOS, `rundll32` with `url.dll,FileProtocolHandler` on Windows, and `xdg-open` everywhere else. It is started without a shell, and the port is the only part of its words that varies. It has no input and no output. When it is missing, or fails within 3 seconds, the command says that the user has to open the address. A program that goes on after that is left alone, because `xdg-open` can last as long as the browser does.

### Stopping

`stop` asks the server through its [API](0012-http-server.md#health-and-stop) and never sends a signal to a process. It then waits up to 12 seconds, which is longer than the 10 after which the server gives up a stop itself. The command works its wait out from the limit that `packages/server` exports, as 2 seconds more, so the two change together. There is no way to force a stop: a server that does not answer is named with its process ID, and the person decides what to do about it.

None of `stop`, `status` and `open` reads the settings, so a mistake in `settings.json` keeps nobody from using them.

### The status

The following is what `status` says of a server that runs:

```text
claude-lens runs on http://127.0.0.1:25367
  Started   2026-12-24 13:20, process 4711
  Build     0123456789ab, the one on this disk
  Web app   ready
  Files     /home/ada/.claude-lens
  Log       /home/ada/.claude-lens/server.log, if it was started in the background
```

The time is that of the user's clock. The build is the hash that the health tells. When the one on the disk is another by now, because the tool was built again while the server ran, the line names both and says to start the server again. The command does not know how the server was started, so it always names [the log](#the-log).

## Finding the running server

The server writes [a small file](0012-http-server.md#where-a-running-server-is-found) with its port, its process ID and its start time into the data folder. The file can be left over from a server that was killed, so the command compares it with what is there. The following diagram shows how, and which of three states it finds.

```mermaid
flowchart TD
    file{"The command reads server.json"} -->|"none, or it cannot be used"| absent["claude-lens does not run"]
    file -->|"it can be used"| process{"The command asks the system whether the process exists"}
    process -->|"no, or it belongs to another user"| absent
    process -->|"yes"| health{"The command asks the port for the health"}
    health -->|"another program or another server answers"| absent
    health -->|"no connection, or no answer in 10 seconds"| silent["claude-lens starts, stops or does not answer"]
    health -->|"name, process ID and start time are the same"| running["claude-lens runs"]
```

The process is looked at with the signal 0, which reaches no process and only tells whether one could be reached. While there is none, no request is sent anywhere, because by then the port can belong to anyone.

- **One connection.** The request to stop goes over the connection on which the health was answered, so it reaches the same program. If that connection was closed meanwhile, the server is looked for anew first, and asked only when it has the same process ID and start time. Another one was started after the first had ended, so the first counts as stopped and the other one is left alone.
- **Only this computer.** The command always asks `127.0.0.1` and follows no redirect. It uses `node:http` with an agent of its own, because the usual ways of Node.js can be told by the environment to use a proxy, which would then get the requests. An answer may take 10 seconds and hold 64 KB. The command works these seconds out from the time that a step of the server's start waits for a locked database, which `packages/server` exports, as twice as long, so the two change together. An answer beyond either limit is none of the server, however it begins.
- **The end of a server.** `stop` waits until the process is gone. A process that has ended can keep its ID until the program that started it takes notice, so it also counts as ended once its file is gone and nothing listens on its port, or once another server has written the file.
- **The lock file** is never opened, as [its rules](0006-database-and-configuration.md#one-server-at-a-time) ask.

### What this cannot tell

- **In the instant between taking its port and writing its file**, a server that starts is not found, and the command says that it does not run.
- **A file that is left over can name a process that now belongs to another program of the user.** When nothing answers on the port, the command then says that the server does not answer, until the next start writes a new file. A start is not held up by this. If a program on that port gave the same name, process ID and start time, it would be taken for the server. Nothing guards against this.
- **A server that was started with `sudo`** belongs to the administrator, so the user's command says that it does not run. It has to be stopped with `sudo` too. It also leaves files in the data folder that belong to the administrator, and which a later server of the user may not be able to write. With such a log, the user can start no server in the background.
- **Containers and sandboxes.** A command and a server in different containers do not see each other's processes, and a sandbox can forbid even the signal 0. The command then says that the server does not run.
- **A server whose data folder was moved or removed while it ran** goes on and holds its port, but `status` and `stop` say that it does not run, and a start on the same port is refused because another program uses it. Stop the server before you move or remove the folder. If it was moved while the server ran, put it back before you start claude-lens again, and `stop` finds the server. A start that was refused meanwhile has made a new `.claude-lens`, which you remove first, because the old folder would otherwise land inside it. If the folder cannot be put back, end the process by hand: a server in the background has `detached-server.js` in its command line.

## Setting up and updating

The command is a link to a checkout of this repository. In that checkout, a person installs, builds and links once:

```sh
npm ci --ignore-scripts
npm run build
npm link
```

`npm link` puts the command where npm keeps the commands that are installed for the whole computer, and a second link beside it that leads to the checkout. It copies nothing, so the command always runs what was built last in the checkout, and an update needs no new link. A version manager keeps these commands apart for each version of Node.js, so there the link is made again after a change of version.

An update follows this order: stop the server, pull, `npm ci --ignore-scripts`, `npm run build`, start. **The server is stopped first**, because the build begins by removing what was built before, and without a build no command works, not even `stop`. A server that still runs then can be stopped with Ctrl and C in its terminal, or with `claude-lens stop` after the build.

**The health may only grow.** After an update, the new command asks a server of the old build. So a field may be added to the [health](0012-http-server.md#health-and-stop), but none is removed, renamed or given other values, or that server counts as one that does not run. Nothing checks this rule.

Both the package at the root and `packages/cli` name the command. The root is what `npm link` links. The link that `npm ci` makes in `node_modules/.bin/` comes from `packages/cli`, and the [check of the built command](0004-workspace-and-checks.md#the-check-of-the-build) uses it. A test holds the two to the same file.

## An old or a missing build

What runs is the build, which Git does not keep. After a pull or an edit it no longer fits the source, and nothing would show that. The command therefore starts with a small program that is not built, the launcher [claude-lens.mjs](../../packages/cli/bin/claude-lens.mjs). It looks at three things before it loads the build:

1. **The version of Node.js.** One that cannot run the tool is refused, with the versions that can. A test holds the launcher to `engines` in [package.json](../../package.json). An old Node.js has to understand the launcher to refuse in words, so the launcher does nothing else and leaves the rest to [run-build.mjs](../../packages/cli/bin/run-build.mjs), and the linter refuses newer syntax in it. By the documentation of Node.js, the words come from version 12.17 on. An older one fails with an error of its own. No old version was tried.
2. **Whether there is a build.** `npm run build` removes the file `.build-hash` first and writes it last, so a build that was cut short has none. Without it, or when a file of the build is missing, the command is refused with the words of what to run. Any other error while the build is loaded, such as an installed package that is missing, is shown as Node.js shows it. Nothing of a session has been read by then.
3. **Whether the build fits the source.** The file holds a hash of the source from the beginning of the build, and the launcher works the hash out again every time, which takes some milliseconds. When they differ, it warns and goes on. The warning also stands above what Node.js says when the old build does not load. A refusal would be worse, because no history is kept while the server does not run. For the same reason, a source that cannot be read is only a warning.

Both refusals end with code 1, whatever the command.

The hash covers the names and the contents of all files in `packages/`, the lock file and `tsconfig.base.json`. It leaves out the tests, the stories and their helpers, the folders `dist` and `node_modules`, everything whose name begins with a dot, and whatever is no regular file. It is careful rather than exact: a change of a comment counts, and so does the backup file of an editor.

This hash is not the one that the [health](0012-http-server.md#health-and-stop) and `status` show. That one is made from the built files, and tells which build a running server has.

## How the code is laid out

`packages/cli/src/` has four topics, and the linter holds [their order](0004-workspace-and-checks.md#import-boundaries). `running-server` finds the server and talks to it. `background` starts one in a process of its own and holds the log. `browser` opens a page. `commands` reads the command line and does what it asks. Everything outside is handed to `runCommand`, such as the home folder, the output, the clock, the browser and the functions that run a server here or in the background. Only `main` in [main.ts](../../packages/cli/src/main.ts) and the program of the background process ask the system for them, so no test can reach the files of a real user, or open the real browser, by leaving something out.

From the server, the package takes `runServer`, the program that a server runs in, the places of the files, the check of a port, what reads `server.json` and the health, and what closes an error.

**A hook of Claude Code must never wait for a start or a stop.** Both can take seconds, and nothing of this tool may hold up a session.

## How it is tested

The unit tests give the commands a made-up server and a clock that they move, so none waits. The integration tests ask real ports how a server is found, and one test runs a real server in its own process through start, status and stop, in a temporary home folder. The launcher, the hash and the build program are run by tests at the root in made-up projects. The start in the background is tested with small made-up programs in real processes, and the log with real files. The [check of the built command](0004-workspace-and-checks.md#the-check-of-the-build) runs the whole, once in the terminal and once in the background. The [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) start the server with the command too, and stop it from one of its pages.

**No test and no check has the command open a browser**, and none runs `claude-lens open` with the program of the system. The commands get a made-up browser, and what starts the program is tested with programs that the tests write themselves. That the page really opens is therefore untried, and only a person can try it.

Not tested either are Windows, two starts at the same time with real servers, a server that another user has started, closing the terminal of a start in the background, and a plain `npm link`, which writes outside the project.
