---
id: "0009"
title: Session store
description: "Which tables hold the history of the sessions and what each value means, how saving the same thing again changes nothing, and what the queries over the history have to watch for."
createdAt: 2026-12-24T10:15:28Z
updatedAt: 2026-12-24T11:39:08Z
---

# Session store

Claude Code deletes its transcripts after 30 days. The topic `sessions` in `packages/server/src/sessions/` keeps what the tool needs of them in the SQLite database, which [Database and configuration](0006-database-and-configuration.md) describes. It can save what was read of a transcript and tell how far a file was read. It has no query that shows a session yet, and nothing outside the tests uses it.

The history holds figures, names and paths, and one text for each session, its [initial prompt](#the-initial-prompt). Nothing that is derived from these is stored yet, neither the BITE and the cost of a call nor the project of a session.

## The tables

The first migration in [migrations.ts](../../packages/server/src/database/migrations.ts) creates the tables. The following diagram shows how they refer to each other.

```mermaid
erDiagram
    session ||--|{ agent : "runs in"
    session ||--o{ session_worktree : "worked in"
    agent ||--o{ turn : has
    agent ||--o{ api_call : made
    agent ||--o{ api_request : sent
    agent ||--o{ api_error : met
    turn |o--o{ api_call : needed
```

- **`session`** holds the ID that Claude Code gave the session, and its initial prompt.
- **`agent`** holds the agents of a session, with the surroundings that each started in and the time it was last active. The main conversation is an agent too, so that every call belongs to exactly one agent. It is the one whose `claude_agent_id` is `NULL`.
- **`turn`** holds the prompt that started a turn: its time, its source and the ID of its row, but not its text.
- **`api_call`** holds the answered calls. A call keeps everything that its price depends on, and the paths of the parts of its usage that the reader did not know. Its BITE and its cost are not stored, because [they are worked out](0005-pricing.md) from the call and the catalog each time.
- **`api_request`** holds every request that was sent, and **`api_error`** every error that came back.
- **`session_worktree`** holds each worktree that a session has worked in. That a session left one is not kept.
- **`transcript_file`** holds how far each transcript was read. It refers to no other table.

A request or an error can belong to a turn as well, which the diagram leaves out. A call, a request or an error has no turn when it came before the first one.

### Values

- **Times** are whole numbers of milliseconds since 1970 in UTC. A transcript is no more exact than that, and such numbers sort and can be divided into days.
- **Token counts** are whole numbers, and no money is stored. The tables are `STRICT`, so SQLite refuses a value that it cannot convert without loss and never rounds one.
- **IDs of Claude Code** are kept as the texts they are. The tables refer to a session and an agent by a small number of their own, so that the long texts are not repeated in every row.

### Where an agent started

The folder, the branch, the version of Claude Code and how it was started stand with the agent and not with the session. The transcript of an agent can be read before that of its main conversation, and the folder of the agent, which may be a worktree of its own, would otherwise pass for that of the session.

`last_active_at` is the latest time of any turn, call, request or error that was saved for the agent, whatever became of it later. It is kept in the same transaction as these. It is `NULL` while there are none.

### Turns

A turn is known by its agent and its index. In the main conversation the index is Claude Code's own. The transcript of another agent has none, so the code that reads it counts: the first prompt starts a turn, and so does each later `user` row from the parent. A message that arrives while the agent works is not such a row. Claude Code hands it over as a [queued message](0007-transcripts.md#prompts-and-turns), which starts no turn, neither here nor in the main conversation. The store only keeps the number.

The index never went down and never came back after another turn in the 14 real transcripts of main conversations that were checked, with 841 prompts and 25 compactions. Several prompts can have the same index, which was seen once. The earliest one starts the turn and is the only one in the table. Of two with the same time, it is the one that was saved first. A prompt that starts no turn is not kept so far.

### The initial prompt

A session has one text at a time: that of the earliest prompt of turn 1 of its main conversation that was read so far. When a later prompt of that turn is read first, its text is stored until the earlier one replaces it.

**A replaced text can stay on the disk.** No query finds it any more, but SQLite can leave its bytes in the database file and in the log until it uses their place again. This also happens when one section holds both prompts, the later one first.

### Projects

There is no table of projects. The project of a session is the repository with its worktrees, and it follows from two stored values:

1. `folder_before_entering` of the session's worktrees, which is the folder the session was in before it first entered one;
2. for a session without a worktree, `start_folder` of its main conversation, with a trailing `.claude/worktrees/<name>` cut off.

A changed rule therefore also holds for old sessions. If a query over all sessions needs the project one day, a later change can store it as a key beside these values.

## Saving

Code that reads a transcript hands a `TranscriptSection` to the `SessionService`. It holds what was read of one agent's transcript in one go, and where the reading stands after it. The topic knows nothing of the rows of a transcript. The code that reads them turns their [facts](0007-transcripts.md#the-facts) into the types of this topic.

The service passes the section to the port `SessionRepository`. Its adapter, `DatabaseSessionRepository`, gets its connection from the start-up code. It saves the section and the progress in one [transaction](0006-database-and-configuration.md#writing-to-the-database), so after a crash the two never disagree.

### What comes again

A transcript can be read twice, a newer version of the tool can read it better, and one call stands in several rows. Everything is therefore stored under an ID, and what comes again changes the row that is there.

| What | Known by | When it comes again |
| --- | --- | --- |
| Call | Its `message.id` | The earliest time stays. The model, the token counts and the unknown parts are replaced. Any other value is replaced too, but never by a missing one |
| Turn | Agent and index | The prompt that started it replaces it, and an earlier prompt takes it over. Any other prompt changes nothing |
| Initial prompt | Its session | Each reading of the prompt that starts turn 1 of the main conversation replaces it, and so does an earlier prompt that takes the turn over. No other prompt writes it |
| Request and error | The ID of the request, the ID of the row | It is replaced |
| Start of an agent | The agent | An earlier start or the same one replaces it, and a later one does not |
| Worktree | Session and folder | It is replaced, but its branch never by a missing one |

The rows of a call are saved in the order of the file, so the last one has the last word on its figures. In about 10,000 real calls, no two rows of a call had different figures.

A later reading can thus correct or complete what an earlier one saved. It never removes a row that it no longer finds.

This matters for the turns of an agent, which the reader numbers itself. When a newer reader finds a prompt that an older one had missed, every later number shifts, and each turn gets its right prompt, because that prompt is the earlier one. This holds as long as each prompt of the agent is later than the one before it. With equal or falling times, one prompt can be lost and another can stand in two turns, and reading again does not repair it.

When a newer reader counts fewer turns, the old turns stay with their old prompts, and calls can stand in the wrong one. A reader that changes the counting in this way must first take away the turns of the agent. No code does this yet.

When a transcript was rewritten, such as to take a secret out of its first prompt, the new text of that prompt replaces the old one, also when it is empty or missing. The row has to keep its ID for this, and the bytes of the old text can [stay on the disk](#the-initial-prompt).

### Copies of a transcript

A copy of a transcript, such as Claude Code makes when a session is branched, repeats the calls of the original in another session. A call, a request or an error stays with the agent that it was first saved for, and the copy changes nothing about it. It is thus never counted twice.

**Read an original before its copy.** Otherwise the copy owns the calls, and the original session lacks them for good. The sum over all sessions is still right. The store cannot tell which of the two is the copy. No copy was among the transcripts that this design was checked against.

This rule is provisional. When the files that changed last are read first, the copy would usually own the calls, so the change that adds the second migration is to store where a session was copied from and to decide by that.

### The progress of a file

A file is known by an ID and not by its path, because Claude Code moves a transcript when its session enters a worktree. The ID is a text that the store does not interpret. Beside the path and the number of bytes read, the progress holds a hash of the bytes just before that point, whether the point lies inside a line that is too long to be read, and the turn that was running there. With the turn, the reading can go on in the middle of one.

Saving a progress replaces the one of the same file, whatever its path was. It also removes the one of another file with the same path, which a replaced file leaves behind. The row of a file that Claude Code has deleted stays.

`resumeFrom` tells where to go on. It answers with `null`, which means from the start, when nothing of the file was read or when an older version of the reader read it. A newer reader may read more from the same rows. A file that was read by a newer reader than the current one is not started over: the reading goes on where the newer reader stopped, so what was added since is still read.

## Querying

The index `api_call_by_agent_and_time` gives the calls of an agent in the order of their time. The unique index over session and agent lists the agents of a session. These measurements come from a trial with 1.95 million made-up calls, about as many as a year is expected to bring. One of its sessions had 5,000 agents and 50,000 calls.

| What | Result |
| --- | --- |
| Size of the database | 641 MB, of which the requests take 191 MB |
| The 50,000 calls of the largest session, grouped into 1,000 buckets | About 0.1 s, and up to 0.4 s the first time |
| The token sums of the 50 newest sessions | About 0.3 s |
| The token sums of all sessions | Almost 3 s |

A query over the history has to watch for the following:

- **Numbers are bound as decimal numbers.** `node:sqlite` binds every number of JavaScript as `REAL`. Comparing and storing are not affected, but `(answered_at - ?) / 50000` then no longer divides whole numbers, and every call lands in a bucket of its own. Write `CAST(? AS INTEGER)`.
- **SQLite can choose a slow order.** It read every call to find those of 50 sessions, which took over 4 seconds the first time. `CROSS JOIN` keeps the tables in the order they are written in: the sessions first, then their agents, then the calls.
- **A list of sessions has to come in pages**, because the sums of all sessions take too long for a page that is loaded often.
- **Failed requests have no index.** A failed request is one that no call has the ID of. Finding those of a session fast needs an index over the agent and the time of `api_request` and one over the `request_id` of `api_call`. In the trial the two took another 190 MB, so they are left to the change that shows failures.

## How it is tested

The tests of the adapter open a real database in a temporary folder and compare whole rows. Another test reads SQLite's plan for a query and fails when the calls of an agent need a scan or a sort. No test measures time. The rule about where to go on reading is tested with a made-up repository behind the port.
