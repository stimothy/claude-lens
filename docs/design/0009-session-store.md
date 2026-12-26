---
id: "0009"
title: Session store
description: "Which tables hold the history of the sessions and what each value means, how saving the same thing again changes nothing, and what the queries over the history have to watch for."
createdAt: 2026-12-24T10:15:28Z
updatedAt: 2026-12-26T19:45:00Z
---

# Session store

Claude Code deletes its transcripts after 30 days. The topic `sessions` in `packages/server/src/sessions/` keeps what the tool needs of them in the SQLite database, which [Database and configuration](0006-database-and-configuration.md) describes. It can save what was read of a transcript and of the small files beside the transcripts of agents, and tell how far a file was read. The [ingestion](0011-ingestion.md) saves with it while the server runs. The same topic answers the pages, as [Session API](0013-session-api.md) describes.

The history holds figures, names and paths, and four kinds of [text](#texts): the initial prompt of a session, its titles, its recaps and the descriptions of its agents. Nothing that is derived from these is stored, neither the BITE and the cost of a call nor the project of a session. The only money in it is what Claude Code itself says that a session has cost.

## The tables

The two migrations in [migrations.ts](../../packages/server/src/database/migrations.ts) create the tables. The following diagram shows the tables of what happens in a conversation, and how they refer to each other.

```mermaid
erDiagram
    session ||--|{ agent : "runs in"
    agent ||--o{ turn : has
    agent ||--o{ message : "was sent"
    agent ||--o{ api_call : made
    agent ||--o{ tool_call : used
    agent ||--o{ api_request : sent
    agent ||--o{ api_error : met
    agent ||--o{ turn_end : finished
    agent ||--o{ compaction : "went through"
    agent ||--o{ recap : wrote
    turn |o--o{ api_call : needed
    api_call |o--o{ tool_call : "asked for"
```

The next diagram shows the tables about a session as a whole and about the files.

```mermaid
erDiagram
    session ||--o{ session_worktree : "worked in"
    session ||--o{ session_title : "is called"
    session ||--o{ session_origin : "derives from"
    session ||--o{ cost_total : "has cost"
    cost_total ||--o{ model_cost : "is made of"
    agent |o--o{ transcript_file : "is written in"
    transcript_file ||--o{ reading_problem : "was not understood in"
```

- **`session`** holds the ID that Claude Code gave the session, and its initial prompt.
- **`agent`** holds the agents of a session, with the surroundings that each started in, its type, the description of what it is for, what started it and the time it was last active. The main conversation is an agent too, so that every call belongs to exactly one agent. It is the one whose `claude_agent_id` is `NULL`. The one whose `claude_agent_id` is `<unknown>` stands for [rows whose agent is in doubt](#whose-a-row-is).
- **`turn`** holds the prompt that started a turn: its time, its source and the ID of its row, but not its text.
- **`message`** holds every prompt, every summary after a compaction and every queued message, without a text. A prompt that starts a turn is here too, so a prompt that starts none is one whose `row_uuid` no turn names.
- **`api_call`** holds the answered calls. A call keeps everything that its price depends on, the skill that Claude was following and the paths of the parts of its usage that the reader did not know. Its BITE and its cost are not stored, because [they are worked out](0005-pricing.md) from the call and the catalog each time.
- **`tool_call`** holds a tool call and its result in one row: the name of the tool, the sizes of the input and of the result, and whether the tool failed, but not what it was given or gave back. A row without `answered_at` has no result yet, and one without `api_call_id` is a result whose tool call was not saved. It has an owner of its own, so that such a result belongs to somebody too.
- **`api_request`** holds every request that was sent, and **`api_error`** every error that came back.
- **`turn_end`**, **`compaction`** and **`recap`** hold what their names say. Only the main conversation says when a turn ended.
- **`session_worktree`** holds each worktree that a session has worked in. That a session left one is not kept.
- **`session_title`** holds the generated title of a session and the one that the user chose.
- **`session_origin`** holds the sessions that Claude Code says a session derives from. The ones that were seen were the session itself, after a compaction, and for a branch the session that it was made of.
- **`cost_total`** and **`model_cost`** hold what a session has cost by Claude Code's own count, for a later comparison with the tool's own sum.
- **`transcript_file`** holds whose transcript each file is and how far it was read.
- **`reading_problem`** holds what the reader did not understand in a file: in how many rows it met each unknown kind of row, each kind that it could not read and each unknown part. [The progress of a file](#the-progress-of-a-file) says what they are compared with.

A message, a request, an error, the end of a turn, a compaction and a recap can belong to a turn as well, which the diagram leaves out. Like a call, each has no turn when it came before the first one.

### Values

- **Times** are whole numbers of milliseconds since 1970 in UTC. A transcript is no more exact than that, and such numbers sort and can be divided into days.
- **Token counts** are whole numbers. The tables are `STRICT`, so SQLite refuses a value that it cannot convert without loss and never rounds one.
- **Money** is the count of Claude Code in dollars, a decimal number as the transcript has it.
- **A position** is the byte at which a row begins in its file, as [the follower](0008-following-transcripts.md#reading-what-was-added) hands it on with each line. A title, the type of an agent and the origin of a session come in rows without an ID and without a time, so only their place in the file tells which is the newest. The position only grows within a file and is the same on every reading, whatever the reader passes over.
- **IDs of Claude Code** are kept as the texts they are. The tables refer to a session and an agent by a small number of their own, so that the long texts are not repeated in every row.

### Where an agent started

The folder, the branch, the version of Claude Code and how it was started stand with the agent and not with the session. The transcript of an agent can be read before that of its main conversation, and the folder of the agent, which may be a worktree of its own, would otherwise pass for that of the session.

A [copied row](0021-copies-of-a-transcript.md) can tell how a conversation started too, but only while nothing else does. Its start is saved where none is stored, and any start that a row of the conversation itself gives, which is never later, replaces it.

`last_active_at` is the latest time at which something was saved for the agent that it did: a turn, a call, a request, an error, the result of a tool, the end of a turn or a compaction. The last three have counted only since the second migration. The result of a tool counts for the conversation that it was handed to, also when the tool call belongs to another one of the same session, and a result that changes nothing counts for nobody. A recap and a message do not count, because they come while nobody works or are followed by a call anyway. It is kept in the same transaction as these, whatever became of them later, and it is `NULL` while there are none.

### Which agents a session has started

A row of the table `agent` does not mean that the session has started an agent. It can also stand for the main conversation, for the [unknown agent](#whose-a-row-is), or for an agent of which only files were found: Claude Code copies the files of the agents into the folder of a [branched session](0021-copies-of-a-transcript.md), and their rows name the original.

**An agent counts when a row of it was read.** It then has a start, or a time at which it was last active. The second is there for an agent that is known from a request alone, because a request says nothing about a start. Such an agent sent something to the API, so it did run.

The subquery `STARTED_AGENTS` in [agent-statements.ts](../../packages/server/src/sessions/session/agent-statements.ts) holds this condition. Whatever counts, lists or draws agents selects from it and never from the table, so that nothing can go without the condition.

### The type of an agent and its parent

The type of an agent comes from the rows of its transcript, and the last one in the file holds. The small file beside the transcript names the type too. It counts as the position -1, before every row, so it holds only while no row has named a type. A [copied row](0021-copies-of-a-transcript.md) never names one, because its place in the file of the copy says nothing about the order in the original.

The parent is not stored as such, because the two places that name it can be read long before the tool call that they name. `agent.started_by_tool_use_id` comes from the small file, and `tool_call.started_claude_agent_id` from the result of the tool call. A query finds the parent like this:

1. Take the tool call that the agent names. When it names none, take those whose results name the agent.
2. Of these, keep only the ones with the name `Agent`, because another tool could give back a field of the same name, and only those that belong to the agent's own session, because two sessions can have agents of the same ID.
3. When several are left, take the one with the earliest result.
4. The owner of this tool call is the parent. When its `claude_agent_id` is `NULL`, the main conversation started the agent.

The tests hold this query as SQL over the [agents that the session has started](#which-agents-a-session-has-started), in [history.test-helper.ts](../../packages/server/src/sessions/history.test-helper.ts).

When no tool call is left, or its owner is `<unknown>`, **the parent is not known**. This also holds when the only tool call that names the agent belongs to another session. This is never the same as the main conversation being the parent. The column `depth` says how many agents deep the agent was started, and 1 means by the main conversation, also when the tool call was never read.

What the reader did not understand of a small file is not kept. Only the [status of the ingestion](0011-ingestion.md#the-small-files-of-agents) shows it.

### Turns

A turn is known by its agent and its number. **The number says in which order the turns of a conversation came, and it is no name.** A page that numbers the turns goes by their rank.

In the main conversation the number is Claude Code's own as long as there was no rewind. Claude Code numbers a prompt by [how deep it stands in the conversation](0007-transcripts.md#a-rewind), so after a rewind the same numbers come again. The history goes on counting instead: the turn after a rewind gets the next number, and every later one moves by the same amount. The rewound turns keep their numbers and their calls, which were paid for. The transcript of another agent has no numbers, so its turns are counted from the first one. [Turns of a conversation](0022-turns-of-a-conversation.md) has the rules for both, and the store only keeps the number. A [queued message](0007-transcripts.md#prompts-and-turns) starts no turn, neither in an agent nor in the main conversation.

**The running turn belongs to one conversation.** A file can hold rows of several, as [Whose a row is](#whose-a-row-is) explains. The caller hands over the turn that was running at the place of a fact together with the conversation that started it. The store gives the fact this turn only when both belong to the same conversation. Otherwise it would name a turn that does not exist, the section could not be saved, and its file would never be read any further.

**Claude Code's own number stays with the message of the prompt,** in `message.own_turn_index`, beside the row that the prompt follows. This also holds for a prompt that starts no turn, such as one from a [copied row](0021-copies-of-a-transcript.md). The two tell which turns were rewound: when the own number of a turn is not greater than that of the turn before it, every earlier turn with the same own number or a greater one was left behind.

They also carry the count from one reading to the next. The number of a turn less the own number of its prompt is by how much the turns have moved, so this difference has no column of its own. The [progress of a file](#the-progress-of-a-file) names the running turn, that turn names the row of its prompt, and the message of the prompt holds what else the next prompt is compared with.

### Texts

The history keeps four kinds of text of a session, and nothing else that the user, Claude or a tool wrote: the initial prompt, the titles, the recaps and the descriptions of the agents.

Each is replaced when its row, or the small file of the agent, is read again, also by nothing: when a reader holds a text back that an earlier one gave, the stored text is erased. A small file that lacks a description is something else. It takes none away, and `undefined` stands for it where `null` stands for a text that is held back.

**The bytes of a replaced or erased text are overwritten.** They are gone from the database file once SQLite has moved the log into it. The log itself can hold them for longer, in rare cases a copy stays in the file, and the copies of the database from before a migration keep them. [What is removed](0006-database-and-configuration.md#what-is-removed) says when.

### The initial prompt

A session has one initial prompt at a time: that of the prompt that starts turn 1 of its main conversation, as far as it was read. When a later prompt is taken for that one at first, its text is stored until the earlier one replaces it. The initial prompt stays also when the user rewinds the conversation to it, because the new prompt starts a turn with a greater number.

### Projects

There is no table of projects. The project of a session is the repository with its worktrees, and it follows from two stored values:

1. `folder_before_entering` of the worktree of the session that was saved first, which is the folder the session was in before it entered one;
2. for a session without a worktree, `start_folder` of its main conversation.

A trailing `.claude/worktrees/<name>` is cut off from either. A changed rule therefore also holds for old sessions. If a query over all sessions needs the project one day, a later change can store it as a key beside these values.

## Saving

Code that reads a transcript hands a `TranscriptSection` to the `SessionService`. It holds what was read of one file in one go, and where the reading stands after it. The topic knows nothing of the rows of a transcript. The topic `ingestion` turns their [facts](0007-transcripts.md#the-facts) into the types of this topic, as [Ingestion](0011-ingestion.md#what-each-row-becomes) describes.

The service passes the section to the port `SessionRepository`. Its adapter, `DatabaseSessionRepository`, gets its connection from the start-up code. It saves the section and the progress in one [transaction](0006-database-and-configuration.md#writing-to-the-database), so after a crash the two never disagree. The small files of agents have no progress. `saveAgentFiles` takes a list of what they say and saves it in one transaction, before or after the transcripts of the agents.

After each saving, the service tells the `FiguresService` which sessions and which of their conversations it was about, because that one [remembers their calls and their figures](0025-figures-of-a-session.md#what-is-remembered). Whatever saves therefore goes through a `SessionService`, and each of these is given the same `FiguresService` as the routes.

**A section should hold at most 2,500 calls or 25,000 rows of a transcript.** Nothing checks this here, and the ingestion [keeps to it](0011-ingestion.md#a-step-that-is-too-long-for-one-section). [Size and time](#size-and-time) says how long saving takes.

### When saving fails

Whoever saves has to know whether the same section can succeed later. The adapter therefore tells two kinds of failure apart, by the number that SQLite gives the error:

- **The database cannot be used**, such as when it is locked, full, damaged or closed. The error is a `HistoryUnavailableError`. The same section can be saved later. This holds for every error of SQLite but those of the other kind, also when the tables are not those that the code knows.
- **The section is refused for what it says**, because a value breaks a constraint, has the wrong type or is too big. The error is a `HistoryRefusalError`, and the section would be refused each time.

Both errors carry SQLite's number of the failure as their code, and name the reason in the fixed words that SQLite has for it. The number also tells the kind of constraint, such as 2067 for a unique one and 1299 for a missing value. Only a closed database has a code of Node.js instead. **Neither error quotes anything of what was to be saved.** SQLite's own message says more, such as the table and the column, and nothing promises that it never quotes a value. It therefore stays in the `cause` of the error.

Finding a progress can fail because the database cannot be used, too. Any other error then means that what is stored cannot be understood, and is passed on as it is.

### Whose a row is

Every fact of a conversation carries its `FactOwner`: the main conversation of a session, an agent, or an unknown agent of the session. Only the functions of this class make one. They ask for everything that a row says about where it belongs, also whether that is in doubt, so code that forgets the doubt does not compile. The row decides before the file that it stands in. The following diagram shows the order for a row of the conversation.

```mermaid
flowchart TD
    row["The caller hands over what a row says of its owner"] --> named{"Does the row name an agent?"}
    named -->|yes| agent["FactOwner gives the fact to that agent"]
    named -->|no| certain{"Is isSidechain false, and nothing about the agent in doubt?"}
    certain -->|yes| main["FactOwner gives it to the main conversation"]
    certain -->|no| file{"Is it the transcript of an agent, and of the session that the row names?"}
    file -->|yes| own["FactOwner gives it to the agent of the file"]
    file -->|no| unknown["FactOwner gives it to the unknown agent"]
```

A request says less. When it names no agent, the main conversation sent it, but in the transcript of an agent the last question above decides.

The session is always the one that the row names. For a [copied row](0021-copies-of-a-transcript.md) that is the session it was copied from. A fact about a session as a whole, such as a title, names its session itself.

**The unknown agent** is stored with the ID `<unknown>`. It keeps calls that were paid for in the sums of their session, without taking them for calls of the main conversation. It has no turns, since nobody can say whose they would be. No such row was seen so far.

**The first owner of a row stays**, with one exception: a row of the unknown agent goes over to an agent of the same session as soon as one claims it, and never back. This is the same for every table whose rows have an ID of their own. Turns are known by their agent and their number instead, so nothing keeps two sessions from each having the turn of one prompt. A row that [says it is a copy](0021-copies-of-a-transcript.md) therefore starts no turn.

**A tool call follows its call.** Its two halves come from different rows, so the owner of its call decides who owns it, whether the tool call or its result is saved first. The owner of the result counts only until the tool call is known. When a call goes over from the unknown agent, its tool calls go with it, also those that an earlier section saved. Once the tool call is there, a result of another session changes nothing. One that was saved before the tool call stays with it, and only a result of the right session that is not earlier replaces it. An earlier one is kept out, also when everything is read again. Should a call of another owner ask for a tool under an ID that is taken, the first tool call stays and the second is lost. No such ID was seen.

**Where a certain row and one in doubt both give a value of a call, the certain one holds.** What else the row in doubt says of the call depends on the order. Read first, it gives the call its time if that is earlier, and each value that the certain row lacks. Read last, it changes nothing in the call. Its tool calls are saved in both orders.

When a row goes over, the agent `<unknown>` stays in the table and so does the time at which it was last active.

### What comes again

A transcript can be read twice, a newer version of the tool can read it better, and one call stands in several rows. Everything is therefore stored under an ID, and what comes again changes the row that is there.

| What | Known by | When it comes again |
| --- | --- | --- |
| Call | Its `message.id` | The earliest time stays. The model, the token counts and the unknown parts are replaced. Any other value is replaced too, but never by a missing one |
| Tool call | Its ID | The half that comes again is replaced as a whole: what was asked, or the result. Either can come first. Of two results, the later one by time holds. A call of another owner changes nothing, and neither does a result of another session once the tool call is there |
| Turn | Agent and number | The prompt that started it replaces it, and an earlier prompt takes it over. In the main conversation, so does a prompt with another number of Claude Code's own. Any other prompt changes nothing |
| Initial prompt | Its session | Each reading of the prompt that starts turn 1 of the main conversation replaces it, and so does an earlier prompt that takes the turn over. No other prompt writes it |
| Request | Its ID | It is replaced, also by missing values, but its turn never by a missing one |
| Error, message, end of a turn, compaction, recap | The ID of the row | It is replaced, also by missing values, but its turn never by a missing one, and neither is the row that a message follows |
| Start of an agent | The agent | An earlier start or the same one replaces it, and a later one does not. That of a copied row replaces none |
| Type of an agent | The agent | One with a greater position or the same one replaces it. A row without a type erases nothing |
| Small file of an agent | The agent | Its values are replaced, but never by a missing one. A description that the reader holds back is erased |
| Worktree | Session and folder | It is replaced, but its branch never by a missing one |
| Title | Session and source | One with a greater position or the same one replaces it |
| Origin of a session | The session and the ID of its origin | One with a greater position or the same one replaces it |
| Cost total | Session and start of the count, and for its parts the model | Each figure keeps the greatest that was saved |
| Problems of a file | The file | They are replaced together with the progress |

The rules do not depend on the order in which files are read, except where this document says so and where [the count of the turns begins again](0022-turns-of-a-conversation.md#where-the-count-begins-again) after a rewind. What comes from a single row is replaced also by missing values, so that a reader that holds a value back takes it away from the history too. Two values are the exception. The turn comes from the place in the file and not from the row, so a copied row does not know it. The row that a message follows is missing from a [copy with an ID of its own](0021-copies-of-a-transcript.md), which would otherwise erase what the original said.

The rows of a call are saved in the order of the file, so the last one has the last word on its figures. In about 10,000 real calls, no two rows of a call had different figures.

A later reading can thus correct or complete what an earlier one saved. It never removes a row that it no longer finds.

This matters for the turns, which the reader counts. When a newer reader finds a prompt or a rewind that an older one had missed, every later number shifts, and each turn gets its right prompt, because that prompt is the earlier one. This holds as long as each prompt of the conversation is later than the one before it. With equal or falling times, one prompt of an agent can be lost and another can stand in two turns, and reading again does not repair it.

In the main conversation, equal times do no harm. All prompts to which one count gives the same number have the same own number, so a stored prompt with another one is left from an earlier count, and the new prompt takes its place at whatever time. An earlier count is that of another reading, or the one before a [new beginning](0022-turns-of-a-conversation.md#where-the-count-begins-again) in the same one. After a new beginning there is one exception: when both prompts are saved in one section and the message of the stored one is not in the history yet, such as when the file is read whole for the first time, the number of the stored one is not known, and the prompt that was sent first keeps the turn. Apart from that, only a prompt with the same own number that was sent before the right one keeps the turn, wherever it stands in the file. It can stand further down, when the times fall, or further up, as [the copied prompts of some branches](0011-ingestion.md#when-a-file-is-read-again) do that a version of the reader before 3 stored as turns. A reading that stops in this turn then compares the next prompt with the wrong one and can miss a rewind.

A turn whose number no prompt gets any more stays with its old prompt. This happens when a newer reader counts fewer turns, and when it moves a turn and gives the old number to no other. After fewer turns, calls can also stand in the wrong one, so a reader that counts fewer must first take away the turns of the conversation. No code does this yet.

When a transcript was rewritten, such as to take a secret out of its first prompt, the new text of that prompt replaces the old one, also when it is empty or missing. The row has to keep its ID for this, and the bytes of the old text [are overwritten](#texts).

**Titles after a replaced file.** When a transcript is [replaced](0008-following-transcripts.md#replaced-files), such as by a shorter one, its last title can begin before the position of the stored one. The old title then stays until a title is written past that position, also when the user had removed it. The same holds for the type of an agent and the origins of a session.

**Titles in two files.** The positions of a title in two files are compared as if they were places in one. When a second file held titles that name the session of the first, an old title there could stand further down than the newest one in the first. The old title would then hold, in whichever order the two are read, until the first file has one past that position. Origins could be held back in the same way, and so could the types in rows that do not say that they are copies. No such file was seen: a [branch](0021-copies-of-a-transcript.md) copies no titles and no origins.

**A worktree in two files.** The rows about a worktree have no time either, and their position is not kept. When two files name the same worktree of a session with different values, such as another branch or another folder before entering it, the file that is read last decides.

**Cost totals.** Claude Code writes the whole total again each time, and a count only grows, so the greatest figure is the newest, whichever total is read first. A total with another start is a count of its own. One that does not say when its count began is stored with the start -1, so that it is one total and not another one each time. A reader that corrects a figure downwards does not get through. Whoever saves a total has to leave out a model whose name the reader withheld: two such models would be taken for one. Their cost is still in the total of the session, so it shows there as a rest that no model explains.

### Copies of a transcript

Claude Code begins the transcript of a branched session with copies of rows of the original. A copied row belongs to the session that it was copied from and is saved under the ID that it has there, and it gives nothing that is known by its place in a file. [Copies of a transcript](0021-copies-of-a-transcript.md) describes what is copied, what each copy gives and which limits are known.

### The progress of a file

A file is known by an ID and not by its path, because Claude Code moves a transcript when its session enters a worktree. The ID is a text that the store does not interpret. Beside the path and the number of bytes read, the progress holds a hash of the bytes just before that point, whether the point lies inside a line that is too long to be read, the number of rows before it, and the turn that was running there with its conversation. With the turn, the reading can go on in the middle of one. Whoever asks for the progress also gets the row of the prompt that started this turn, Claude Code's own number of it and the row that it follows. They are found through the turn and its message.

It also holds the problems of the whole file up to that point, as totals and not only those of the last section. The code that reads the file gets them back with the progress and adds to them. The number of rows, `read_rows`, is there for them: only with it can a page say how large a part of a file was not understood, and it cannot be found out any more once Claude Code has deleted the transcript. The store does not count. The ingestion adds each row, also one that the reader could not read and one that was too long to be given to it. A section that is saved twice, or a file that is read again from the start, therefore counts nothing twice.

Saving a progress replaces the one of the same file, whatever its path was. It also removes the one of another file with the same path, which a replaced file leaves behind. When that other file was only moved and is seen at its new path later, it no longer has a progress and is read again from its start. This costs time and counts nothing twice. The problems of a file go with its progress, so they are written after it. The row of a file that Claude Code has deleted stays.

**A file that is read from its start has no running turn yet.** The follower [says so](0008-following-transcripts.md#what-the-caller-has-to-do) with `fromStart`, also when a progress of the file is stored, because its content was replaced. The store does not notice this. Whoever reads the file must then begin without the stored running turn, number of rows and problems. Otherwise its first rows would count towards a turn of the old content, and the counts would hold the old rows as well.

`resumeFrom` tells where to go on. It answers with `null`, which means from the start, when nothing of the file was read or when an older version of the reader read it. A newer reader may read more from the same rows. A progress that was saved before the second migration comes back without a running turn and with no rows read. The [reader version](0011-ingestion.md#when-a-file-is-read-again) therefore began above any that could have saved a progress before. A file that was read by a newer reader than the current one is not started over: the reading goes on where the newer reader stopped, so what was added since is still read.

## Querying

The index `api_call_by_agent_and_time` gives the calls of an agent in the order of their time. The unique index over session and agent lists the agents of a session. The index `tool_call_by_started_agent` finds the tool call that started an agent, and holds only the rows that name one. The measurements in this table come from a trial of the first migration with 1.95 million made-up calls, about as many as a year is expected to bring. One of its sessions had 5,000 agents and 50,000 calls.

| What | Result |
| --- | --- |
| The 50,000 calls of the largest session, grouped into 1,000 buckets | About 0.1 s, and up to 0.4 s the first time |
| The token sums of the 50 newest sessions | About 0.3 s |
| The token sums of all sessions | Almost 3 s |

What the answers cost with the pricing of each call was measured on its own, for [the list](0013-session-api.md#what-it-costs) and for [one session](0025-figures-of-a-session.md#what-it-costs).

A query over the history has to watch for the following:

- **Numbers are bound as decimal numbers.** `node:sqlite` binds every number of JavaScript as `REAL`. Comparing and storing are not affected, but `(answered_at - ?) / 50000` then no longer divides whole numbers, and every call lands in a bucket of its own. Write `CAST(? AS INTEGER)`.
- **SQLite can choose a slow order.** It read every call to find those of 50 sessions, which took over 4 seconds the first time. `CROSS JOIN` keeps the tables in the order they are written in: the sessions first, then their agents, then the calls.
- **A list of sessions has to come in pages**, because the sums of all sessions take too long for a page that is loaded often. The order of the list needs the latest activity of every session, for which SQLite reads the whole table `agent`.
- **Nothing leads from an agent to its files.** Whoever needs the problems of a session starts from `reading_problem`, which has few rows, and keeps to that order with `CROSS JOIN`.
- **Most tables have no index for the rows of one agent.** SQLite reads the whole table to find them in `message`, `tool_call`, `api_request`, `api_error`, `turn_end`, `compaction` and `recap`. The same holds for the tool calls of one call. The change that first shows such rows adds the index it needs, with a migration.
- **Failed requests have no index.** A failed request is one that no call has the ID of. Finding those of a session fast needs an index over the agent and the time of `api_request` and one over the `request_id` of `api_call`. In the trial the two took another 190 MB, so they are left to the change that shows failures.

## Size and time

These measurements come from a trial of both migrations with 2 million made-up calls. For each 1,000 calls it had about 1,100 tool calls with their results, 290 messages, 80 ends of a turn, 5 recaps and 3 compactions, as the real transcripts have on average. The database took 957 MB: 686 MB for the calls, the requests and the turns, 173 MB for the tool calls, 82 MB for the messages and 15 MB for the rest.

Saving a section takes two waits, and both grow with the history. While the section is saved, no other connection can write. After the commit SQLite copies the log into the database file, which it calls a checkpoint, and another connection can write by then. **The thread that saves is blocked during both**, because `node:sqlite` works synchronously, so a server that saves on its main thread answers no request in the meantime. The table gives the median of seven sections of each size, on a machine that was busy with other work.

| Calls in the section | Saving, empty database | Saving, 2 million calls | Checkpoint, 2 million calls | Thread blocked, 2 million calls |
| --- | --- | --- | --- | --- |
| 1,000 | 0.1 s | 0.3 to 0.4 s | 0.3 to 0.4 s | 0.6 to 0.8 s |
| 2,500 | 0.2 s | 0.7 to 0.9 s | 0.5 to 0.8 s | 1.3 to 1.7 s |
| 5,000 | 0.6 s | 1.5 to 8.7 s | 0.9 to 1.9 s | 2.4 to 10.6 s |
| 10,000 | 1.8 s | 3.0 to 3.3 s | 1.5 to 1.8 s | 4.6 to 5.0 s |

The two figures of a range come from two runs. How busy the machine is counts for as much as the size: the slowest section of 2,500 calls took 5.7 s to save, against 0.8 s in the other run. Another connection that wants to write [waits 250 milliseconds](0006-database-and-configuration.md#opening-the-database) and then gets an error. The limit of a section keeps the usual wait short, and guarantees nothing.

These figures are from before the database [overwrote what is removed](0006-database-and-configuration.md#what-is-removed). That costs nothing that could be measured. In a later trial with 500,000 calls, on a machine with little other work, a new section of 2,500 calls took 0.67 to 0.70 s to save with overwriting and 0.71 to 0.72 s without. Saving the same section again took 0.37 to 0.38 s, and the checkpoint 0.37 to 0.39 s, both with and without it.

A section in which a call goes over from the unknown agent waits longer. No index leads from a call to its tool calls, so one statement reads the whole table for all calls of a session that go over. In a trial with 2 million tool calls it took 0.17 s for one call and 0.3 to 1.1 s for 2,500. No call was seen that would need it. An index on `api_call_id` belongs to the change that first shows tool calls, and took about 2 s to add to such a table.

## How it is tested

The tests of the adapter open a real database in a temporary folder and compare whole rows. Each kind of row is saved in more than one order, and the takeover from the unknown agent is tried for every table. A table of cases covers who owns a row. What becomes of a branched session is [tested with the ingestion](0011-ingestion.md#how-it-is-tested). Other tests read SQLite's plan for a query and fail when the calls of an agent, or the last one of a conversation, need a scan or a sort, or when finding the tool call that started an agent needs a scan. One test erases and replaces a text and then looks for its bytes in the database file. No test measures time. The rule about where to go on reading is tested with a made-up repository behind the port.
