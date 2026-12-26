---
id: "0011"
title: Ingestion
description: "How the server reads the transcripts into its history: which row becomes what, how turns and problems are counted, what happens when something fails, what the status tells, and when a file is read again."
createdAt: 2026-12-24T16:01:57Z
updatedAt: 2026-12-26T10:59:41Z
---

# Ingestion

The topic `transcripts` [follows the files](0008-following-transcripts.md) of Claude Code and [reads single rows](0007-transcripts.md). The topic `sessions` [keeps the history](0009-session-store.md) and knows nothing of rows. The topic `ingestion` in `packages/server/src/ingestion/` stands between the two and is the only one that knows both the rows and what the history keeps of them. `transcripts` imports `sessions` for one thing: the port through which it tells [which sessions run](0013-session-api.md#whether-a-session-runs).

It has two parts. The function `sectionsFrom` turns the lines of one step of the follower into the sections that the history saves, and only calculates. The class `IngestionService` runs the follower, saves these sections, and knows what to do when something fails. The [local server](0012-http-server.md#the-start) starts it with every start and ends it with every stop.

## The service

The start-up code hands the `IngestionService` everything that it needs: the history, the files, a clock, how often to look, the function that [closes an error](0012-http-server.md#what-is-logged-of-an-error) before anything of it is shown, and two functions that listen. It has these functions of its own:

- `run` follows the files until the service is stopped. It does not end because of a failure. A service runs once.
- `stop` ends the run as soon as the section that is being saved is saved, also in the middle of a long step or of a pause. The service looks before each section and each small file whether a stop was asked for. `run` has ended when its promise is fulfilled.
- `status` tells [how the reading goes](#the-status).

The service makes the follower itself, because a follower runs only once and [a failure](#when-something-fails) can call for another.

It also tells with `incompleteSessions` which sessions [lack rows that were written](#sessions-that-are-incomplete).

**Whoever listens hears two things.** `onSessionsChanged` gets the IDs of the sessions that a section or the small file of an agent says something about, each time that one was saved, and those that have become incomplete or whole again. A section can name other sessions than that of its file, and `sessionsNamedIn` of the topic `sessions` finds them all. `onStatusChanged` says that `status` tells something else than before, and carries nothing. Both can come many times in a second, and holding that back is left to whoever listens, which is what [the events](0013-session-api.md#the-events) do.

## From a step to a section

The following diagram shows how a step of lines reaches the history.

```mermaid
flowchart TD
    step["The follower hands a step of lines to the service"] --> aside{"Is the file set aside, and does the step not begin at its start?"}
    aside -->|yes| pass["The service passes the lines over"]
    aside -->|no| ask["The service asks the history how far it has read the file"]
    ask --> fits{"Do the lines begin there, or at the start of the file?"}
    fits -->|no| refuse["sectionsFrom throws ProgressMismatchError"]
    fits -->|yes| read["sectionsFrom reads the rows from top to bottom and collects their facts"]
    read --> hand["sectionsFrom hands over the section with the new progress"]
    hand --> save["The service saves both in one transaction"]
    save --> tell["The service says which sessions it saved"]
```

**Nothing about a transcript is remembered between two steps**, except that it was [set aside](#when-something-fails). What the next step has to know comes with the stored [progress](0009-session-store.md#the-progress-of-a-file): the turn that is running with the prompt that started it, the number of rows and what was not understood. Going on after a restart is therefore the same as going on after the last step, and a file can be cut at any line without a change in the history.

A cut makes a difference in two cases, and neither was seen: a result that stands before its tool call and belongs to another session, and two messages that ask for a tool under the same ID while the owner of one is in doubt. What the history then keeps of the tool call, and when it says that an agent was last active, depends on which of the rows were saved together. [Whose a row is](0009-session-store.md#whose-a-row-is) has the rules.

**The lines have to fit the stored place.** Each step says at which byte it began, also when it holds no line. When this is not the byte that the history has reached, something else has saved the file meanwhile. No second server can, because [only one at a time](0006-database-and-configuration.md#one-server-at-a-time) uses the history, but a program that does not keep to that lock can. The rows would then get a wrong turn and be counted wrongly, so nothing is made of the step. The service asks for the stored place right before it makes the first section of the step and does not wait in between, so nothing else in the process can come between the two.

**The start of a file is an exception.** When a step says that it begins there, the file is new, was replaced or is read again. The stored turn, rows and problems no longer hold, and the section begins without them.

## What each row becomes

The reader gives each row as a [fact](0007-transcripts.md#the-facts). The table shows which lists of a section it goes into.

| Fact of the reader | Goes into the section as |
| --- | --- |
| `call` | A call and one tool call for each tool it asks for. When the row names the type of its agent, also as that type |
| `toolResults` | One result for each tool |
| `prompt` | A message, which is a prompt or the summary after a compaction. When it [starts a turn](#turns), also as that turn |
| `queuedMessage` | A message. It starts no turn |
| `request`, `apiError`, `turnEnd`, `compaction`, `recap` | One entry of the same kind |
| `worktree` | A worktree. A row that says that the session works in none becomes nothing |
| `mainAgent` | The type of the main conversation |
| `title` | A title |
| `derivedFrom` | One origin for each session that the row names |
| `costTotal` | A cost total. A model whose name was withheld is left out of its parts, because two of them would be taken for one |

A type, a title and an origin come without a time. They get the byte at which their row begins as their position, so that the history can tell the newest.

Two values of the facts are not kept: the block of the answer that a row of a call holds, and the row that a compaction follows. Of the context of a row, the ID of its prompt is not kept, the row that it follows is kept for messages only, and its own ID is not kept for a call or the result of a tool.

Every row of the conversation, also one without a fact such as an attachment, can tell [how a conversation started](#how-a-conversation-started). The other rows without a fact become nothing. They count as read, and [Rows that wait for a later change](0007-transcripts.md#rows-that-wait-for-a-later-change) names those that hold something worth keeping.

**A row that was [copied into a branched session](0021-copies-of-a-transcript.md)** goes into the same lists, but gives nothing that depends on its place in the file: it starts no turn and gets none, and it names no type of an agent. The running turn of the file goes on as if the row were not there.

**Whose a row is** decides the [`FactOwner`](0009-session-store.md#whose-a-row-is) of the history. The ingestion hands over all that a row says about it, and also whether the agent is among the parts of the row that the reader did not understand.

## Turns

The history gives a fact the turn that was running where its row stands. The main conversation and an agent have [turns of different kinds](0009-session-store.md#turns).

**In the transcript of a main conversation** every prompt carries Claude Code's own number of its turn, except for a prompt that belongs to the running one. As long as there was no rewind, the turn gets this number. [After a rewind](0007-transcripts.md#a-rewind) Claude Code gives a number again that it has given before, and the turns are counted on. Each prompt with a number is compared with the prompt that started the running turn, as the following diagram shows.

```mermaid
flowchart TD
    prompt["Claude Code has numbered a prompt of the session of the file"] --> running{"Does a turn of this conversation run?"}
    running -->|no| own["The ingestion starts a turn with Claude Code's own number"]
    running -->|yes| compare{"How does its own number compare with that of the prompt that started the turn?"}
    compare -->|greater| moved["The ingestion starts a turn with the own number, moved by as much as the running turn"]
    compare -->|smaller| rewind["The ingestion takes it for a rewind and starts a turn with the next number"]
    compare -->|the same| row{"Do both prompts follow the same row, or both none?"}
    row -->|yes| rewind
    row -->|no| none["The ingestion leaves the prompt in the running turn"]
```

After turns 1, 2 and 3, a rewind to the second prompt gives the prompt the own number 2 and the turn the number 4. The turn has moved by two, and so has every later one: the next prompt has the own number 3 and starts turn 5. [By how much the turns have moved](0009-session-store.md#turns) follows from what the history keeps, so the next section can go on from it.

- **What a rewind is compared with** is only the prompt that started the running turn, and not any earlier one. A second rewind to the same prompt is therefore one more turn, and so is a rewind of a turn that made no call.
- **Two prompts with the same number that follow different rows** share a turn. One such pair was seen among 1,349 numbered prompts in real transcripts. The second prompt arrived 2 milliseconds after the first, and no call was answered between them. The first one in the file starts the turn, and what follows is never compared with the second. When the user rewinds to such a second prompt while their turn is running, the rewind is missed: the new prompt has the same number and does not follow the row that the first one follows.
- **Only a rewind to the first prompt was seen** in a real transcript. The other kinds rest on the number being the depth in the conversation. A rewind that the rule misses leaves two turns in one, as before, and one that it sees wrongly adds a turn.

**In the transcript of an agent** there are no numbers, so the turns are counted. A rewind of the main conversation changes nothing about them. The first prompt of the agent starts turn 1, whoever sent it. Each later prompt starts the next turn when its origin is `coordinator`, which is what Claude Code calls the parent. A prompt with any other origin, such as one that the user sent to the agent, belongs to the running turn. So does the summary after a compaction.

Two kinds of rows of somebody else were seen in a transcript. Copied rows [have no part in the turns](#what-each-row-becomes). The rows in the files of agents that were [copied into the folder of a branch](0021-copies-of-a-transcript.md) name the original without saying that they are copies. For these and for any other row of somebody else, these rules hold:

- **A prompt of somebody else in the transcript of an agent** starts no turn, neither one of the agent nor one of its own conversation, also when it carries a number.
- **A prompt of another session in the transcript of a main conversation,** if it carries a number, starts the turn of this number in that session.
- **A prompt of an agent in the transcript of a main conversation** starts no turn, because nobody can say which one it would be.
- **A prompt with a number whose agent is in doubt** ends the running turn in the transcript of a main conversation. The turn itself is not saved, and what follows has no turn until the next number, instead of a wrong one.

After a turn of another session or of an agent in doubt, the next prompt of the conversation finds no turn of its own running. It gets Claude Code's own number again, also when the turns had moved before. Neither kind of row was seen in a real transcript.

## How a conversation started

The folder, the branch and the version that a conversation started with come from the earliest of its rows, and of several with the same earliest time from the last one. It is not simply the first row of the file, because the times in a file do not only grow. The history applies the same rule to what it already has, so the result does not depend on where the file was cut. A row whose agent is in doubt says nothing about a start.

Two kinds of row are treated apart:

- **A copied row** says how its original started only as long as nothing else does. Of several, the first one in the file counts, whatever its time, because [the earliest would depend on where the file was cut](0021-copies-of-a-transcript.md).
- **An earlier prompt of the user that was [handed down to an agent](0007-transcripts.md#prompts-handed-down-to-an-agent)** says nothing about a start. It carries the time at which the user wrote it, long before the agent ran.

When several rows share the earliest time and name different surroundings, the result depends on the reading in two cases:

- The file is read again and the reading stops before the last of these rows. What an earlier one of them says then holds until the reading goes on.
- Two files hold rows of the same conversation. The file that is read last then decides.

## What was not understood

A row that cannot be read never stops the others. It is counted under its kind, and so is a row of a kind that nobody knows. A part of a row that is not understood is counted under its path, once for each row, however often the row holds it. The counts of a file grow with each step and are stored with its progress, beside the number of all its rows.

**A prompt that cannot be read** starts no turn. What follows it counts towards the turn before it, up to the next prompt that starts one. In the transcript of an agent, where the turns are counted, the numbers of later turns can be wrong too:

- When the prompt came from the parent and was not the first of the agent, every later turn has a number that is one too low.
- When it was the first of the agent, the next prompt starts turn 1, whoever sent it, and what stands before that one has no turn. If the next prompt came from the parent, its turn and every later one have a number that is one too low.
- Any other prompt would have started no turn, so nothing changes.

A reader that understands the row corrects this when the file is read again.

An error of any other kind is a mistake in the code. It is passed on, so that a fault that may be in every row does not pass for an odd row.

**A file keeps at most 250 different names.** Each saving writes all problems of the file again, so a file in which each row names something new would slow down every later one. The rows with any further name are counted together as `<others>`, once for each of the three sorts of problem. Since the names that come first are the ones that stay, the result does not depend on where the file was cut.

**A line of more than 32 MiB** is [passed over by the follower](0008-following-transcripts.md#reading-what-was-added). It is counted as an unreadable row under the name `<tooLong>` in the step in which it begins, and among the rows of the file. It can have held a prompt, and then the same holds as for a prompt that cannot be read, but a better reader does not correct it.

No kind of row and no field can have one of these two names. A name of the reader consists of [short names](0007-transcripts.md#what-leaves-a-row), the mark `[]` and the words `<withheld>` and `<synthetic>`, and no short name holds an angle bracket.

## A step that is too long for one section

A section should hold [at most 2,500 calls or 25,000 rows](0009-session-store.md#saving), because saving holds the write lock. A step of the follower usually has 256 KiB, and the largest that was seen in real transcripts had 279 rows and 41 rows of calls. After one very long line, however, a step can hold up to 32 MiB of ordinary rows.

`sectionsFrom` cuts such a step into parts. It reads a part only when the service asks for it. The service saves each one and lets everything else in the process have its turn before the next is read. A single row is never cut.

**Only the last part moves the progress on.** Every other part is saved with the progress from before the step. When the server stops between two parts, the whole step comes again. Saving the same facts twice changes nothing, apart from [the two cases](#from-a-step-to-a-section) in which a cut makes a difference.

When the step begins at the start of the file, the progress from before it is that start, with the current version of the reader. If the stored progress stayed, a stop between two parts would leave a new reader at the place where the old one had stopped, and the rows before it would never be read again.

## When a file is read again

[reader-version.ts](../../packages/server/src/ingestion/reader-version.ts) holds one number, which is stored with the progress of each file. When it is raised, every transcript that still exists is read again from its start. The number began at 2, because 1 stands for a reading from before the history kept the running turn and the number of rows.

**Raise it whenever the same row would lead to something else in the history.** That can come from a change of the reader of the rows as well as from a change of this topic. A test holds what made-up transcripts become, and says this when it fails: the whole section of a main conversation with every kind of row, the facts of copied rows, the turns of a conversation that was rewound, and those of an agent. It notices only what their rows show, so a changed rule for a case that they do not hold passes it.

A change after which an agent has fewer turns than before needs more than a new number: the old turns would stay. [What comes again](0009-session-store.md#what-comes-again) describes this.

**A new reading adds and corrects, but takes nothing away.** The version 4 brought the [count after a rewind](#turns). As long as Claude Code has the transcript, a new reading gives every turn of a rewound conversation its own prompt and its own calls, wherever it stops and goes on. It leaves one thing behind. In a branch that was rewound to a prompt before its own first one, an earlier version stored a turn under a smaller number than any that the branch has now. That turn stays without a call, and when its number is 1, so does the initial prompt that came with it.

The version 3 brought the rule for copied rows. In a history that an earlier version had filled, a new reading clears the names that were not understood then. When the original of a branch was never read, it also adds the original, or its main conversation, with the start that the first copied row gives and without a call. It mends nothing else that this version changes. Copied calls stay with a branch that had been read before its original, and every branch keeps the turns, the initial prompt, the early start and the type of agent that it got from its copies. The prompts that were handed down to agents stay as messages, and these agents keep their early starts. How many agents a session has started is right at once, because this is worked out [when it is asked for](0009-session-store.md#which-agents-a-session-has-started).

## The small files of agents

The follower also hands over the [small file](0008-following-transcripts.md#which-files-are-followed) that describes an agent. The service [reads it](0007-transcripts.md#agents-and-their-parents) and saves what it says in a transaction of its own. The files come in no fixed order with the transcripts, and all of them come again whenever a follower starts.

What was not understood in a small file is not stored. The service counts it in memory and [shows it in the status](#the-status) by its name, with the number of files. A file counts with its latest reading, so one that Claude Code had not finished writing disappears from the count when it is complete. The entry of a file that Claude Code has deleted stays until the next follower starts.

## When something fails

A failure stops as little as it can. There are three circles.

- **A row.** It is [counted](#what-was-not-understood), and the next one is read. In the same way, a small file that cannot be read or saved is counted and holds up nothing else.
- **A file.** When the history refuses a section for what it says, or when a mistake in the code keeps the section from being made, the transcript is set aside. The other files are read on.
- **The run.** When the database cannot be used, when the lines do not fit the stored place, or when the follower itself fails, the follower ends. The service waits and then starts another one, which goes on from what the history holds.

In the second and the third circle no line is lost as long as the transcript exists, because the stored progress moves only together with what was saved. In the first, the progress moves past the row that could not be read, and a new start does not read it again. Only a raised [reader version](#when-a-file-is-read-again) does, or a file that comes from its start.

### A file that is set aside

The [status](#the-status) says why. For a section that the history refuses, it shows the class `HistoryRefusalError`, SQLite's number of the refusal as the code, and the fixed words of SQLite for it, such as "The history refuses what was to be saved: constraint failed." The number tells which kind of constraint was broken, but neither tells the table or the value. For a mistake in the code it shows the class of the error only, and its code if it has one.

The follower does not know that the lines were not saved and goes on in the file. The service passes these lines over before it looks at the stored place, which they would not fit. The stored progress stays, so a later reading begins with the section that was refused. The same file is read again when it comes from its start, such as after its content was replaced, and all files set aside are tried again when another follower starts.

An entry belongs to the file and not to its path. It shows the path that the file had when it was set aside. When the file is deleted, or when another one takes its place at that path, the entry stays until the next follower starts, although the new file is read as usual.

Until then the session stands still in the history, and nothing in the history says so. Only the status does. No row was found that the history refuses, so a refusal points to a mistake in the code, which may be in every file. Going past the refused rows would lose data without a sign.

### A pause of the run

The history tells a [failure of the database](0009-session-store.md#when-saving-fails) from a refusal of what is to be saved. The following diagram shows what the run does after one.

```mermaid
stateDiagram-v2
    reading: The follower reads what is there
    following: The follower waits for more
    paused: The service waits
    [*] --> reading: run is called
    reading --> following: the follower has caught up
    reading --> paused: the follower fails
    following --> paused: the follower fails
    paused --> reading: the service starts another follower
    reading --> [*]: stop is called
    following --> [*]: stop is called
    paused --> [*]: stop is called
```

The first pause takes 5 seconds, and each further one twice as long, up to 5 minutes. **The length goes back to 5 seconds only when a follower has caught up**, and not when something was saved. One file can fail each time while others are still saved, and every new follower lists and looks at all files again.

The service starts the next follower only after the `run` of the last one has settled, so two never work at once. A new follower finds anew what cannot be followed.

A stored progress that cannot be understood is no failure of the run. The service answers the follower that there is none, so the file is read from its start and its progress is replaced.

### An error of whoever listens

When `onSessionsChanged` or `onStatusChanged` throws an error, the service notes it in the status and goes on. What the listener was told has already happened. If the error reached the follower, the history would take in one section for each pause. An error of `onStatusChanged` changes the status itself, and the listener is not called again for that, because it could fail for ever.

### Sessions that are incomplete

The figures of a session are too low when rows of it were written that the history does not have. The service knows of this for two reasons: a transcript of the session is [set aside](#a-file-that-is-set-aside), or it is out of reach. That is so when a transcript or the folder of its agents [cannot be opened or is a link](0008-following-transcripts.md#problems), which is not followed. The second counts only when the path tells the session. The small file of an agent does not count, because no figure comes from it.

The service keeps this in memory and stores none of it. After a start or a pause, a session therefore counts as whole until the reading has met the obstacle again. When the transcript behind the mark is deleted, the mark goes, although its unread rows are lost: at the next look when it was out of reach, and with the next follower when it was set aside.

## The status

`status` gives a picture of the moment it is called. A page is shown [a part of it](0013-session-api.md#the-state-of-the-reading), without a path.

| Value | What it tells |
| --- | --- |
| `activity` | `reading` until nothing that the follower found is waiting to be read any more, then `following`. A file that could not be read is among the `followingProblems` and does not hold this up. `paused` with the failure and its time. `stopped` before the run and after it |
| `filesSetAside` | Each transcript that is set aside, with its path, its session, its agent and the failure |
| `followingProblems` | What the follower [cannot follow now](0008-following-transcripts.md#problems), each with the time since when |
| `smallFileProblems` | What was not understood in the small files of agents, and the class of an error that kept one from being saved, each with the number of files |
| `listenerFailure` | The last error of a listener, and how many there were |

While the status is `reading`, a session can be in the history by half, and its sums can still grow. This is also so after a pause.

One file that is set aside points to that file. Many with the same class of error point to a fault that they share, such as tables that do not fit the code.

**A failure shows the class and the code of its error, and its message only when that is known to quote nothing.** The status ends on a page, and the message of an unforeseen error can quote what a session says. Three messages are seen here: that the history is unavailable, that it refuses a section, and that lines do not fit the stored place. The start-up code hands in the function that closes an error, which is [the one for everything that the server logs](0012-http-server.md#what-is-logged-of-an-error). Its list of classes is the only one. The status leaves out where the error was thrown and what caused it.

## The thread and the write lock

The service works on the main thread of the server. While it reads the rows of a step and saves them, nothing else in the server runs. It gives way after each section.

**The first run is not the only long one.** Everything is read again when the [reader version](#when-a-file-is-read-again) is raised, and when the number of the disk changes, because the files then count as new. The history is full by then, so each step takes longer. In a trial with 2 million stored calls, reading 170 MB took 16 seconds, so a folder of several hundred megabytes takes one to a few minutes, in short steps.

**A locked database blocks the whole server.** SQLite waits [up to 250 milliseconds](0006-database-and-configuration.md#opening-the-database) for the write lock, and `node:sqlite` waits on the thread that asks. The wait belongs to the connection, so it is the same for everything that uses it. The service pauses and tries again anyway, so a longer wait would gain nothing, and the growing pause makes the attempts rare.

**The log is moved often.** SQLite moves its log into the database file [after 200 pages](0006-database-and-configuration.md#opening-the-database) instead of the usual 1,000. In a trial, this cut the longest step to between a third and three quarters, and the whole run took no longer.

A second program that writes to the history has to hold [the lock on the data folder](0006-database-and-configuration.md#one-server-at-a-time), so it can do so only while no server runs. Within the server, whatever else writes over a connection of its own has to do as the service does. When it does not get the write lock, it undoes its attempt, waits and repeats the whole transaction. It never writes without the lock.

## Time

The first two trials ran the service alone, before the log was moved as often as now.

**Real transcripts.** The service read 474 transcripts with 607 MB and 460 small files into an empty database on disk. The machine was busy with other work.

| What | Whole run | Sections | One section, median | One section, longest |
| --- | --- | --- | --- | --- |
| First run | 12.4 s | 2,672 | 2.4 ms | 15 ms |
| Restart with nothing new | 0.3 s | 0 | | |
| Everything again, as after a raised reader version | 11.8 s | 2,672 | 2.5 ms | 11 ms |

Nothing was set aside, and every row and every small file was understood. The thread was never blocked for longer than 18 ms at a time.

**A large history.** These figures come from a trial with made-up data: a database on disk with 2 million calls and 854 MB, to which 40 transcripts of 600 calls each were added. They hold reading the rows of a step, asking for the progress and saving, all of which block the thread. The first run began with nothing of the database in memory, and the second followed it. The machine was very busy with other work.

| Step | Median | 95% | 99% | Longest |
| --- | --- | --- | --- | --- |
| 256 KiB with about 37 calls, first run | 11 ms | 143 ms | 238 ms | 413 ms |
| 256 KiB with about 37 calls, second run | 9 ms | 60 ms | 65 ms | 101 ms |
| One row, as in a live session, first run | 0.6 ms | 0.9 ms | 1.1 ms | 32 ms |
| One row, as in a live session, second run | 0.6 ms | 0.8 ms | 1.1 ms | 31 ms |

The longest steps are those after which SQLite moves its log into the database file.

**In the server.** The built server read 400 made-up transcripts with 622 MB and 80,000 calls into an empty history, while a page listened to its events and asked for the list of sessions after each. The computer had little other work. The reading took 18 seconds, and nothing blocked the thread for longer than 28 ms. A request sent meanwhile waited 20 ms at most, and the list 63 ms. After a restart, the server had looked at all files 0.6 seconds after its process began.

## How it is tested

The unit tests hold a table of cases for the turns, the edges of each limit, the place that a step has to fit and what a transcript of each kind becomes. Those of the service use a made-up folder, a made-up history and a clock whose time passes only when the test says so. They hold each circle of failure, the length of the pauses, and a stop in each state: before the run, while it reads, between two parts of a step, while it follows, in a pause, and between a failure and its pause.

An integration test of the service reads real files in a temporary folder into a real database: a first run, a restart, a file that grows, one that is replaced, one that the tables refuse, a locked database, and a stop in four of these states. After each it compares the history with one that has read the same files without a stop. No test waits for a pause or for the lock, and a run that does not end or does not pause fails the test at once or within its time limit.

An integration test of the sections reads three made-up transcripts, of a main conversation, an agent and a copy with rows in doubt, into a real database. It compares every table after reading each file whole with the same tables after a stop at every line, after another order of the files, after taking the files in turns, after reading everything twice and after a stop between two parts of a step.

The integration tests in `sections/copies/` do the same with a made-up session that was rewound and branched, with the files of its agents in both folders. They also stop between any two rows of a main transcript while everything else is read. They try copies that have IDs of their own and a branch of a branch in the same way, and hold what each session has in the end, what a branch says when it is read alone, and what each order leaves when the copies name the session between.

Those in `sections/rewinds/` hold the turns of conversations that were rewound: to the first prompt, to a later one and to the last one, several times, in a branch, and beside an agent. Each is read whole, with a stop between any two rows, twice, and over a history that has the numbers of the version before the rule, and has to end with the same turns.
