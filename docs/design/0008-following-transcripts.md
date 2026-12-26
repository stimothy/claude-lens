---
id: "0008"
title: Following transcripts
description: "How the server finds Claude Code's transcripts, reads what is added to them without disturbing a session, tells a replaced file from a grown one, and hands each complete line on."
createdAt: 2026-12-24T10:23:46Z
updatedAt: 2026-12-26T03:27:56Z
---

# Following transcripts

Claude Code adds rows to its transcripts while a session runs. The server has to notice this, read only what is new and hand each complete line on. This is the work of the `TranscriptFollower` in `packages/server/src/transcripts/following/`. It does not look into a line: [Transcripts](0007-transcripts.md) describes what the rows say and how one is read.

The [ingestion](0011-ingestion.md) runs the follower in the local server and saves what it hands on.

What this document says of Claude Code's files was seen in about 420 transcripts of the versions 2.1.351 to 2.1.358 on macOS. Every example is made up.

## Never in the way of a session

The files belong to Claude Code, and a fault of this tool must not reach a session. The follower therefore only looks:

- It opens a file only to read it, for one step at a time, and holds no file open in between. It takes no lock.
- The port `TranscriptFiles`, through which it reaches the files, has no function that could change, move or delete anything.
- It is given the folder `projects` and looks at and watches nothing above it. That folder may itself be a symbolic link, which Node.js resolves by itself, for the reading as for the watching. Its path has to be given without `..`, as `join` and `resolve` of `node:path` return it. The list tidies the path and the watch does not, so with `..` behind a missing folder or a link the watch fails or looks at another folder. A link that is found below it is not followed, because it could lead anywhere. [Links and other obstacles](#links-and-other-obstacles) says what is checked and what remains possible.
- It watches files only on macOS, for the reason that [Events and sweeps](#events-and-sweeps) gives.

## Which files are followed

| File below `projects/` | What it is |
| --- | --- |
| `<project>/<session>.jsonl` | The main conversation of a session |
| `<project>/<session>/subagents/agent-<agent>.jsonl` | The transcript of an agent |
| `<project>/<session>/subagents/agent-<agent>.meta.json` | The small file that describes the agent |

The files of an agent are also found in folders further below `subagents/`, although none was seen there. In the folder of a session itself, a stray `.jsonl` file or a link with such a name is reported and not read. Of the folders in it, only `subagents/` is looked into, so what lies in another one, such as the stored results of tools, is neither read nor reported.

A file named `agent-<agent>.jsonl` directly in a project folder is not followed, because its path does not tell its session. It is reported like any other `.jsonl` file in an unexpected place.

The session and the agent are taken from the path. The names agreed with the rows in every file that was compared.

A transcript does not stay where it is. When a session enters a worktree, Claude Code can move its transcript and the folder of its agents to another project folder. The file keeps its identity then.

The **file about an agent** is not made of lines and is replaced as a whole, usually once, when the agent has finished. The follower hands on its whole text when it is new and whenever its length or its time has changed, together with the session and the agent from the path. What the text says is read by `readAgentFile`, which [Agents and their parents](0007-transcripts.md#agents-and-their-parents) describes. It can appear before the transcript of its agent. It has no position, so it is handed on again after a restart.

## Reading what was added

The follower reads a transcript in steps. The following diagram shows one of them.

```mermaid
flowchart TD
    read["The follower reads the bytes before its position and the new ones behind it"] --> there{"Is it still the file that was listed?"}
    there -->|no| list["The follower asks for a new list of the files"]
    there -->|yes| same{"Do the bytes before the position have the hash that was kept?"}
    same -->|no| start["The follower goes back to the start of the file"]
    same -->|yes| complete{"Is there a complete line?"}
    complete -->|no| wait["The unfinished line stays unread until the next look"]
    complete -->|yes| hand["The follower hands on the lines with the new position"]
    hand --> keep["The caller keeps both, and only then the next step begins"]
```

A step reads 256 KiB. When the next line is longer than that, the step is repeated with twice the length until the line fits. A line of more than 32 MiB is not held in memory: it is passed over up to its end, and the [position](#the-position) says so meanwhile, by which the caller can count it. The longest line that was seen had 188 KB.

A line is handed on as text without its line break, with the byte at which it begins. The bytes are read as UTF-8, and nothing else about a line is checked. An empty or a broken line is handed on too, and it is for the reader of the rows to refuse it. With the lines comes the byte at which the step began. The caller can compare it with the place it has kept, also for a step without a line and for one whose first line follows the rest of a line that is passed over.

### The position

A position says how far a transcript has been read. It consists of plain values, so that the caller can store it:

| Value | Meaning |
| --- | --- |
| `fileId` | Identifies the file. It is made of the numbers of the device and of the inode, and only the adapter knows this |
| `path` | Where the file was, for a person who looks at the position |
| `offset` | The byte at which the next line begins |
| `precedingHash` | The SHA-256 of the last 1,024 bytes before the offset, or of fewer near the start |
| `insideSkippedLine` | Whether the offset lies inside a line that is passed over |

The hash stands in for the text, which must not leave the transcript. The history has a place for these five values in the [progress of a file](0009-session-store.md#the-progress-of-a-file), beside what only the reader of the rows needs.

A file keeps its `fileId` when it is moved, so reading goes on where it was. If the number of a device changes, such as when a disk is attached in another way, its files count as new and are read again. That costs time and changes nothing else, because saving is idempotent.

### Replaced files

A transcript has been replaced when its `fileId` is another one, or when the bytes before the offset no longer have the hash. In these cases the `fileId` stays the same, and only the hash can show the replacement:

- The file was shortened, also when it has grown past the old offset again.
- A row before the offset was removed or inserted, which shifts all that follows.
- The file system has given the inode of a removed file to a new one.

The follower then reads the file from its start and says so with `fromStart`.

A replacement is noticed only when the `fileId` or these bytes differ. When a file has the same `fileId` and the same 1,024 bytes before the offset, reading goes on at the offset, and whatever else has changed before it goes unnoticed. This holds for a file that was overwritten in place, for one that was cut and written again and for a new one with the inode of a removed file. No replaced transcript was seen, so these rules rest on made-up cases.

Lines that were handed on before stay valid. The calls in them were made and paid for, whatever became of the file.

### Links and other obstacles

Something else can take the place of a file or of a folder after it was listed. A link could lead out of `projects/`, and a named pipe would keep whoever opens it waiting for a writer, and with it the reading of all other files. The follower therefore looks again right before each access:

- **Before a file is read**, each folder between `projects/` and the file, and the file itself, is checked without following a link. When one of them is a link, nothing is opened.
- **Before the list goes down into a folder**, that folder and those above it are checked in the same way.
- **The file is opened** without waiting, and what was opened has to be a file. The system is also told to refuse a link in the place of the file. Node.js has neither of these two flags on Windows, so only the checks hold there, which could not be tried.

What is refused [becomes a problem](#problems), and a new list follows. The checks cost a few short calls of the system for each step and each folder, and none for an event. In a trial with 848 made-up files they made a list take about a quarter longer, and reading 256 MB took 0.7 seconds instead of 0.5. The other figures in this document were measured without them.

They make it unlikely that a link is followed, and not impossible. Node.js cannot open a path relative to a folder that is already open. Whoever swaps a folder for a link between the check and the access can therefore still lead the follower elsewhere, and on Windows whoever swaps the file itself can too. Only somebody who can already write below `projects/` as the user can do this.

## Events and sweeps

A **sweep** lists all followed files and reads those whose length or time has changed. It opens no other file. It runs at the start and then 30 seconds after the last one has ended. Listing 838 files took about 30 milliseconds of processor time.

On macOS, **events** of the file system also say at once when to look. They are gathered for 100 milliseconds, so that several additions become one step. An event about a file that is not known, or about a folder, asks for a new list after one second.

Claude Code also adds to files that are not followed, and an event about one of them must not ask for a new list each time. The adapter therefore leaves out the events about three kinds of path: whatever lies directly in the folder of a session, except `subagents/` itself, whatever lies in another folder of a session than `subagents/`, and a name with a dot below `subagents/` that is not the name of a followed file. If such a name belongs to a new folder, the next sweep finds what is in it. An event about any other file directly in `projects/` or in a project folder still asks for a list. The adapter does this itself and not through the option `ignore` of `fs.watch`, which the first versions of Node.js 24 do not have and would silently pass over.

Events are only hints: when they are late, missing or wrong, the next sweep finds the change. macOS, for one, reports nothing about a file that a program holds open until it closes it. In a trial of eight minutes, Claude Code never worked in that way: each of 77 additions had its event within about a tenth of a second.

On every other platform nothing is watched, and only the sweeps find new lines. Node.js 24 cannot have Linux watch a whole tree. It walks through the tree instead, while everything else in the server waits, and puts a watch on every single file. These watches come from a limited number that Claude Code itself uses, so the tool could take them away from a session. The start-up code chooses the pause between two sweeps and the gathering time, and can shorten the pause on such a platform. That nothing is watched is then one of the [problems](#problems).

The follower was tried beside a real Claude Code on macOS only. On Linux, the checks in CI run its [tests](#how-it-is-tested) and those of the whole flow, all with made-up transcripts. It was never run on Windows, where it is also not known whether a file keeps its `fileId`.

## The first import

At the first start there can be hundreds of megabytes to read. Two things keep the server answering meanwhile. After each step the follower gives way to everything else that waits in the process, and it goes on only when the caller has kept the last lines. A trial read 509 MB in 1.3 seconds, and in 2.5 seconds with every line parsed as JSON. Nothing else had to wait longer than 3 milliseconds at a time. Saving takes its own time on top.

The file that changed last is read first, so that the sessions of the day appear before the old ones. A file that an event names goes ahead of the waiting ones, and one that is only partly read takes turns with it. This order serves the user and is no promise.

The caller can hear when the follower has caught up, through `onCaughtUp`. It is called each time that nothing that was found is waiting to be read any more: once after the first import, and again after each later look. This does not mean that every file was read. One that could not be read is [among the problems](#problems) and comes again with a later look.

## What the caller has to do

The follower calls back, and five rules hold for the code behind it:

- **Keep the lines and their position together.** `onLines` gets both, and the next step waits for its promise. When they are saved in one transaction, a crash loses nothing. `positionOf` has to find each position again by its `fileId`, also while the follower runs, because a moved file is found through it. A file whose position is not found is read from its start, which costs time and loses nothing.
- **Catch the fault of a single row or of a file about an agent.** An error that a callback throws ends the whole run, for all files, and `run` passes it on. When a save fails because the database cannot be used, this is right: the next follower gets the lines again from the kept position. When only what one file says is refused, the caller need not end the run. It can keep the old position and [pass over the further lines of that file](0011-ingestion.md#a-file-that-is-set-aside). A row that cannot be read must not end the run, and neither must a file about an agent that Claude Code has not finished writing. It comes again when it is complete.
- **Always settle the promise.** The follower waits for the promise of `onLines` and of `onAgentFile` without a limit. One that is never settled holds `run` for ever: no other file is read any more, and `stop` does not end the run either.
- **Rely on no order of files.** An agent can arrive before the conversation that started it. The lines of one file do arrive in their order. When `fromStart` is set, what the caller remembers of the earlier lines of that file no longer holds.
- **Expect repetition.** The same lines and the same file about an agent can come more than once.

A file without a position is read from its start. This is also how files are read again once the reader of the rows has learned more: the caller stores the version of the reader with each position and gives back none that an older version has stored. Claude Code deletes a transcript 30 days after its last change, so older ones cannot be read again.

## Problems

A problem with one file or folder never stops the others. The follower keeps a list of those that hold now, and `problems` hands it out. Each has its path, a reason from the table, the code of the operating system, if there is one, and the time at which it was first met. It also has the session, if the path tells one, and says whether rows of that session are out of reach because of it. They are for the reasons `unreadableFolder`, `unreadableFile` and `symbolicLink`, unless the path is that of the small file of an agent. A pipe in the place of a transcript does not count, because `notAFile` holds only until the next list. A problem never holds anything of what a file says.

| Reason | What happened | What follows |
| --- | --- | --- |
| `unreadableFolder` | A folder could not be listed | Each sweep tries again |
| `unreadableFile` | A file could not be read | Each sweep tries again |
| `agentFileTooLong` | The file about an agent has more than 1 MiB | It is looked at again when it changes |
| `unknownFile` | A `.jsonl` file lies where no transcript is expected: directly in `projects/`, in a project folder or in the folder of a session, or below `subagents/` | It is not read |
| `symbolicLink` | A link lies where a transcript or its folder can lie, or has taken the place of one. Any link directly in `projects/`, in a project folder or below `subagents/` counts, whatever its name. Directly in the folder of a session, only a link named `subagents` or ending in `.jsonl` does | It is not followed |
| `notAFile` | Something else, such as a named pipe, has taken the place of a file since that was listed | It is not read |
| `notWatched` | The watch failed, or without a code: the platform is not watched | A failed watch is started again by each sweep |

**A missing `projects` is a state and no problem.** Claude Code makes this folder when it is first used on a computer, so nothing is wrong while it is not there. `transcriptsFolder` then tells `missing`, and otherwise `present`, also before the first list. The follower goes by what the system answers when it is to list `projects` itself: `ENOENT` means that the folder is missing, which a link that leads nowhere also gives. `problems` then holds neither the `unreadableFolder` nor the `notWatched` that come from this alone. That the platform is not watched is still among them, and so is any other failure, such as a folder that may not be opened. Each sweep looks for the folder again. `onTranscriptsFolderChanged` is called each time that it has come or gone, and from then on everything that is wrong is a problem as described here.

A problem leaves the list as soon as a look shows that it is over: when the file can be read, when the next list of the files no longer meets it, or when the watch runs again. Its time stays the same for as long as it lasts. `onProblemsChanged` is called each time that a problem comes or goes. It carries nothing, because whoever listens can ask for the list. A line that is too long is not in it, because it is never over. The caller sees it in the position and [counts it](0011-ingestion.md#what-was-not-understood).

A file that disappears between two looks is no problem, because Claude Code moves and deletes files.

Any other error is a mistake in the code, also one with which Node.js refuses an argument, such as an offset that was stored wrongly. It is not turned into a problem but ends the run.

## How it is tested

The file system and the clock are ports. The unit tests use a made-up folder and a clock whose time passes only when the test says so, which makes every order of events repeatable. The integration tests list and read real files in a temporary folder.

No unit or integration test waits for a real event, because it could come late and make the test flaky. The [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) add rows to a made-up transcript on the disk and wait until a page shows them, which macOS brings about by its events and Linux by the sweep. They do not tell which of the two it was, and have a limit far above both. That the events of macOS lead to new lines at once was tried by hand. In that trial, new lines were handed on between 0.04 and 0.25 seconds after the time that Claude Code had written into them.
