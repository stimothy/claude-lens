---
id: "0014"
title: Command line
description: "How the command claude-lens starts the server, finds the one that runs, tells its status and stops it, how it is set up and updated, and how it notices an old or a missing build."
createdAt: 2026-12-25T03:34:06Z
updatedAt: 2026-12-25T04:59:36Z
---

# Command line

The command `claude-lens` starts the [server](0012-http-server.md) on the user's own computer, stops it and tells how it is. It is the package `packages/cli`. This document explains what each command does, how it finds the server that runs, and how the command is set up and notices that its build is old.

## The commands

| Command | What it does | Code 0 | Code 1 |
| --- | --- | --- | --- |
| `claude-lens start` | Runs the server in this terminal until it is stopped | The server was stopped | It already runs, cannot start, failed, or did not [stop in order](0012-http-server.md#health-and-stop) |
| `claude-lens stop` | Stops the server and waits until it has ended | It has stopped, or did not run | It does not answer, or did not stop in time |
| `claude-lens status` | Tells whether the server runs, and where | It runs and answers | It does not |

`claude-lens --help` shows the usage. The command shows it too when it is used in a wrong way, and then ends with code 2. A code of 2 therefore always means that the command itself was wrong. Results go to the standard output, and warnings and refusals to the standard error. A command whose output nobody reads any more still does its work, and ends with the same code. An error that nobody foresaw is written in [the closed form of the server](0012-http-server.md#what-is-logged-of-an-error), which quotes nothing of a session.

### Starting

`start` runs the server in its own process, with nothing in between, so Ctrl and C reaches the server and [stops it in order](0012-http-server.md#health-and-stop). From then on, the server alone writes to the terminal.

`start --port <port>` holds over the [setting](0006-database-and-configuration.md#the-settings) for this one start, and passes the same check. With 0, the system chooses a free port. The other commands find the server on whatever port it listens.

A start is refused when the server already answers. When its process is there but silent, the start goes on, because only [the lock on the data folder](0006-database-and-configuration.md#one-server-at-a-time) decides whether another server may run. It waits for one that is just ending, and refuses in words when it is not freed.

### Stopping

`stop` asks the server through its [API](0012-http-server.md#health-and-stop) and never sends a signal to a process. It then waits up to 12 seconds, which is longer than the 10 after which the server gives up a stop itself. There is no way to force a stop: a server that does not answer is named with its process ID, and the person decides what to do about it.

Neither `stop` nor `status` reads the settings, so a mistake in `settings.json` keeps nobody from using them.

### The status

The following is what `status` says of a server that runs:

```text
claude-lens runs on http://127.0.0.1:25367
  Started   2026-12-24 13:20, process 4711
  Build     0123456789ab, the one on this disk
  Web app   ready
  Files     /home/ada/.claude-lens
```

The time is that of the user's clock. The build is the hash that the health tells. When the one on the disk is another by now, because the tool was built again while the server ran, the line names both and says to start the server again.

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
- **Only this computer.** The command always asks `127.0.0.1` and follows no redirect. It uses `node:http` with an agent of its own, because the usual ways of Node.js can be told by the environment to use a proxy, which would then get the requests. An answer may take 10 seconds and hold 64 KB. A longer one is no answer of the server, however it begins.
- **The end of a server.** `stop` waits until the process is gone. A process that has ended can keep its ID until the program that started it takes notice, so it also counts as ended once its file is gone and nothing listens on its port, or once another server has written the file.
- **The lock file** is never opened, as [its rules](0006-database-and-configuration.md#one-server-at-a-time) ask.

### What this cannot tell

- **In the instant between taking its port and writing its file**, a server that starts is not found, and the command says that it does not run.
- **A file that is left over can name a process that now belongs to another program of the user.** When nothing answers on the port, the command then says that the server does not answer, until the next start writes a new file. A start is not held up by this. If a program on that port gave the same name, process ID and start time, it would be taken for the server. Nothing guards against this.
- **A server that was started with `sudo`** belongs to the administrator, so the user's command says that it does not run. It has to be stopped with `sudo` too. It also leaves files in the data folder that belong to the administrator, and which a later server of the user may not be able to write.
- **Containers and sandboxes.** A command and a server in different containers do not see each other's processes, and a sandbox can forbid even the signal 0. The command then says that the server does not run.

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

`packages/cli/src/` has two topics, and the linter holds [their order](0004-workspace-and-checks.md#import-boundaries). `running-server` finds the server and talks to it. `commands` reads the command line and does what it asks. Everything outside is handed to `runCommand`, such as the home folder, the output, the clock and the function that runs the server. Only `main` in [main.ts](../../packages/cli/src/main.ts) asks the system for them, so no test can reach the files of a real user by leaving something out.

From the server, the package takes `runServer`, the places of the files, the check of a port, what reads `server.json` and the health, and what closes an error.

**A hook of Claude Code must never wait for a start or a stop.** Both can take seconds, and nothing of this tool may hold up a session.

## How it is tested

The unit tests give the commands a made-up server and a clock that they move, so none waits. The integration tests ask real ports how a server is found, and one test runs a real server in its own process through start, status and stop, in a temporary home folder. The launcher, the hash and the build program are run by tests at the root in made-up projects. The [check of the built command](0004-workspace-and-checks.md#the-check-of-the-build) runs the whole.

Not tested are Windows, a server that another user has started, and a plain `npm link`, which writes outside the project.
