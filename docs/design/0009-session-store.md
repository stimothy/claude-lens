---
id: "0009"
title: Session store
description: "Which tables hold the history of the sessions and what each value means, how saving the same thing again changes nothing, and what the queries over the history have to watch for."
createdAt: 2026-12-24T10:15:28Z
updatedAt: 2026-12-26T10:04:21Z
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

A [copied row](#copies-of-a-transcript) can tell how a conversation started too, but only while nothing else does. Its start is saved where none is stored, and any start that a row of the conversation itself gives, which is never later, replaces it.

`last_active_at` is the latest time at which something was saved for the agent that it did: a turn, a call, a request, an error, the result of a tool, the end of a turn or a compaction. The last three have counted only since the second migration. The result of a tool counts for the conversation that it was handed to, also when the tool call belongs to another one of the same session, and a result that changes nothing counts for nobody. A recap and a message do not count, because they come while nobody works or are followed by a call anyway. It is kept in the same transaction as these, whatever became of them later, and it is `NULL` while there are none.

### Which agents a session has started

A row of the table `agent` does not mean that the session has started an agent. It can also stand for the main conversation, for the [unknown agent](#whose-a-row-is), or for an agent of which only files were found: Claude Code copies the files of the agents into the folder of a [branched session](#copies-of-a-transcript), and their rows name the original.

**An agent counts when a row of it was read.** It then has a start, or a time at which it was last active. The second is there for an agent that is known from a request alone, because a request says nothing about a start. Such an agent sent something to the API, so it did run.

The subquery `STARTED_AGENTS` in [agent-statements.ts](../../packages/server/src/sessions/session/agent-statements.ts) holds this condition. Whatever counts, lists or draws agents selects from it and never from the table, so that nothing can go without the condition.

### The type of an agent and its parent

The type of an agent comes from the rows of its transcript, and the last one in the file holds. The small file beside the transcript names the type too. It counts as the position -1, before every row, so it holds only while no row has named a type. A [copied row](#copies-of-a-transcript) never names one, because its place in the file of the copy says nothing about the order in the original.

The parent is not stored as such, because the two places that name it can be read long before the tool call that they name. `agent.started_by_tool_use_id` comes from the small file, and `tool_call.started_claude_agent_id` from the result of the tool call. A query finds the parent like this:

1. Take the tool call that the agent names. When it names none, take those whose results name the agent.
2. Of these, keep only the ones with the name `Agent`, because another tool could give back a field of the same name, and only those that belong to the agent's own session, because two sessions can have agents of the same ID.
3. When several are left, take the one with the earliest result.
4. The owner of this tool call is the parent. When its `claude_agent_id` is `NULL`, the main conversation started the agent.

The tests hold this query as SQL over the [agents that the session has started](#which-agents-a-session-has-started), in [history.test-helper.ts](../../packages/server/src/sessions/history.test-helper.ts).

When no tool call is left, or its owner is `<unknown>`, **the parent is not known**. This also holds when the only tool call that names the agent belongs to another session. This is never the same as the main conversation being the parent. The column `depth` says how many agents deep the agent was started, and 1 means by the main conversation, also when the tool call was never read.

What the reader did not understand of a small file is not kept. Only the [status of the ingestion](0011-ingestion.md#the-small-files-of-agents) shows it.

### Turns

A turn is known by its agent and its index. In the main conversation the index is Claude Code's own. The transcript of another agent has none, so [the ingestion counts](0011-ingestion.md#turns): the first prompt starts a turn, and so does each later `user` row from the parent. A message that arrives while the agent works is not such a row. Claude Code hands it over as a [queued message](0007-transcripts.md#prompts-and-turns), which starts no turn, neither here nor in the main conversation. The store only keeps the number.

**The running turn belongs to one conversation.** A file can hold rows of several, as [Whose a row is](#whose-a-row-is) explains. The caller hands over the turn that was running at the place of a fact together with the conversation that started it. The store gives the fact this turn only when both belong to the same conversation. Otherwise it would name a turn that does not exist, the section could not be saved, and its file would never be read any further.

The index never went down and never came back after another turn in the 14 real transcripts of main conversations that were checked, with 841 prompts and 25 compactions. Several prompts can have the same index, which was seen once. The earliest one starts the turn and is the only one in the table. Of two with the same time, it is the one that was saved first. The table `message` keeps the others too.

Nobody knows which index Claude Code gives a prompt after the user has rewound the conversation, because no transcript that was read holds a rewind. If an index came back, the later prompt would not start a turn here, and its calls would count towards the earlier one. A message therefore keeps the position that its own row gives and the row that it follows, also when it comes from a [copied row](#copies-of-a-transcript), which starts no turn and names none. After a rewind two prompts follow the same row, so a later migration can find them and repair the turns.

### Texts

The history keeps four kinds of text of a session, and nothing else that the user, Claude or a tool wrote: the initial prompt, the titles, the recaps and the descriptions of the agents.

Each is replaced when its row, or the small file of the agent, is read again, also by nothing: when a reader holds a text back that an earlier one gave, the stored text is erased. A small file that lacks a description is something else. It takes none away, and `undefined` stands for it where `null` stands for a text that is held back.

**The bytes of a replaced or erased text are overwritten.** They are gone from the database file once SQLite has moved the log into it. The log itself can hold them for longer, and in rare cases a copy stays in the file. [What is removed](0006-database-and-configuration.md#what-is-removed) says when.

### The initial prompt

A session has one initial prompt at a time: that of the earliest prompt of turn 1 of its main conversation that was read so far. When a later prompt of that turn is read first, its text is stored until the earlier one replaces it.

### Projects

There is no table of projects. The project of a session is the repository with its worktrees, and it follows from two stored values:

1. `folder_before_entering` of the worktree of the session that was saved first, which is the folder the session was in before it entered one;
2. for a session without a worktree, `start_folder` of its main conversation.

A trailing `.claude/worktrees/<name>` is cut off from either. A changed rule therefore also holds for old sessions. If a query over all sessions needs the project one day, a later change can store it as a key beside these values.

## Saving

Code that reads a transcript hands a `TranscriptSection` to the `SessionService`. It holds what was read of one file in one go, and where the reading stands after it. The topic knows nothing of the rows of a transcript. The topic `ingestion` turns their [facts](0007-transcripts.md#the-facts) into the types of this topic, as [Ingestion](0011-ingestion.md#what-each-row-becomes) describes.

The service passes the section to the port `SessionRepository`. Its adapter, `DatabaseSessionRepository`, gets its connection from the start-up code. It saves the section and the progress in one [transaction](0006-database-and-configuration.md#writing-to-the-database), so after a crash the two never disagree. The small files of agents have no progress. `saveAgentFiles` takes a list of what they say and saves it in one transaction, before or after the transcripts of the agents.

After each saving, the service tells the `FiguresService` which sessions it was about, because that one [remembers their figures](0013-session-api.md#how-the-figures-are-worked-out). Whatever saves therefore goes through a `SessionService`, and each of these is given the same `FiguresService` as the routes.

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

The session is always the one that the row names. For a [copied row](#copies-of-a-transcript) that is the session it was copied from. A fact about a session as a whole, such as a title, names its session itself.

**The unknown agent** is stored with the ID `<unknown>`. It keeps calls that were paid for in the sums of their session, without taking them for calls of the main conversation. It has no turns, since nobody can say whose they would be. No such row was seen so far.

**The first owner of a row stays**, with one exception: a row of the unknown agent goes over to an agent of the same session as soon as one claims it, and never back. This is the same for every table whose rows have an ID of their own. Turns are known by their agent instead, so nothing keeps two sessions from each having the turn of one prompt. A row that [says it is a copy](#copies-of-a-transcript) therefore starts no turn.

**A tool call follows its call.** Its two halves come from different rows, so the owner of its call decides who owns it, whether the tool call or its result is saved first. The owner of the result counts only until the tool call is known. When a call goes over from the unknown agent, its tool calls go with it, also those that an earlier section saved. Once the tool call is there, a result of another session changes nothing. One that was saved before the tool call stays with it, and only a result of the right session that is not earlier replaces it. An earlier one is kept out, also when everything is read again. Should a call of another owner ask for a tool under an ID that is taken, the first tool call stays and the second is lost. No such ID was seen.

**Where a certain row and one in doubt both give a value of a call, the certain one holds.** What else the row in doubt says of the call depends on the order. Read first, it gives the call its time if that is earlier, and each value that the certain row lacks. Read last, it changes nothing in the call. Its tool calls are saved in both orders.

When a row goes over, the agent `<unknown>` stays in the table and so does the time at which it was last active.

### What comes again

A transcript can be read twice, a newer version of the tool can read it better, and one call stands in several rows. Everything is therefore stored under an ID, and what comes again changes the row that is there.

| What | Known by | When it comes again |
| --- | --- | --- |
| Call | Its `message.id` | The earliest time stays. The model, the token counts and the unknown parts are replaced. Any other value is replaced too, but never by a missing one |
| Tool call | Its ID | The half that comes again is replaced as a whole: what was asked, or the result. Either can come first. Of two results, the later one by time holds. A call of another owner changes nothing, and neither does a result of another session once the tool call is there |
| Turn | Agent and index | The prompt that started it replaces it, and an earlier prompt takes it over. Any other prompt changes nothing |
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

The rules do not depend on the order in which files are read, except where this document says so. What comes from a single row is replaced also by missing values, so that a reader that holds a value back takes it away from the history too. Two values are the exception. The turn comes from the place in the file and not from the row, so a copied row does not know it. The row that a message follows is missing from a [copy with an ID of its own](#copies-of-a-transcript), which would otherwise erase what the original said.

The rows of a call are saved in the order of the file, so the last one has the last word on its figures. In about 10,000 real calls, no two rows of a call had different figures.

A later reading can thus correct or complete what an earlier one saved. It never removes a row that it no longer finds.

This matters for the turns of an agent, which the reader numbers itself. When a newer reader finds a prompt that an older one had missed, every later number shifts, and each turn gets its right prompt, because that prompt is the earlier one. This holds as long as each prompt of the agent is later than the one before it. With equal or falling times, one prompt can be lost and another can stand in two turns, and reading again does not repair it.

When a newer reader counts fewer turns, the old turns stay with their old prompts, and calls can stand in the wrong one. A reader that changes the counting in this way must first take away the turns of the agent. No code does this yet.

When a transcript was rewritten, such as to take a secret out of its first prompt, the new text of that prompt replaces the old one, also when it is empty or missing. The row has to keep its ID for this, and the bytes of the old text [are overwritten](#texts).

**Titles after a replaced file.** When a transcript is [replaced](0008-following-transcripts.md#replaced-files), such as by a shorter one, its last title can begin before the position of the stored one. The old title then stays until a title is written past that position, also when the user had removed it. The same holds for the type of an agent and the origins of a session.

**Titles in two files.** The positions of a title in two files are compared as if they were places in one. When a second file held titles that name the session of the first, an old title there could stand further down than the newest one in the first. The old title would then hold, in whichever order the two are read, until the first file has one past that position. Origins could be held back in the same way, and so could the types in rows that do not say that they are copies. No such file was seen: a [branch](#copies-of-a-transcript) copies no titles and no origins.

**A worktree in two files.** The rows about a worktree have no time either, and their position is not kept. When two files name the same worktree of a session with different values, such as another branch or another folder before entering it, the file that is read last decides.

**Cost totals.** Claude Code writes the whole total again each time, and a count only grows, so the greatest figure is the newest, whichever total is read first. A total with another start is a count of its own. One that does not say when its count began is stored with the start -1, so that it is one total and not another one each time. A reader that corrects a figure downwards does not get through. Whoever saves a total has to leave out a model whose name the reader withheld: two such models would be taken for one. Their cost is still in the total of the session, so it shows there as a rest that no model explains.

### Copies of a transcript

When a session is branched, Claude Code begins the transcript of the new session with copies of rows of the original. It copies the rows of the conversation as it stood, without the turns that a rewind had left behind and without the rows that have no ID, such as requests and titles. A copied row keeps its `uuid`, its time and the IDs of its call and its tools, but it names the branch as its session. It also gets the field `forkedFrom` with the session and the `uuid` of its original, by which the reader [knows it](0007-transcripts.md#copied-rows). This was read from one session and its branch, which Claude Code 2.1.358 wrote.

**A copied row belongs to the session that it was copied from**, and is saved under the ID that it has there. A call therefore counts for the session that made it, once and whichever of the two files is read first. The branch shows only what it did itself, and starts with its first own row.

**A copied row gives nothing that is known by its place in a file**, because the branch holds only a part of the original:

- It starts no turn and names none. The turn that is running for the rows of the branch goes on.
- It says nothing about the type of an agent.
- It gives a start only where none is stored. When the branch is read alone, the first copied row in the file gives it, and not the earliest one. The times of a transcript do not only grow, so with the earliest one the start would depend on where the reading was cut.

Everything else of a copied row is saved like that of any other row. It says the same as the original, so nothing changes when one replaces the other.

A copied row whose `forkedFrom` names another `uuid` than its own has an ID of its own. The row that it follows is then a row of the branch, so it does not say which row its original follows, and the message keeps what the original said. No real file had this shape.

**The files of the agents** are copied into the folder of the branch as they are. Their rows go on naming the original, so they say the same twice. The branch keeps rows of the table `agent` for these files, and none of them [counts as an agent that it has started](#which-agents-a-session-has-started).

These limits are known:

- **A branch of a branch can make the order count.** It is not known which session its copies name. When they name the first original, the order changes nothing. When they name the session between, a row that this one had copied itself is taken for a row of its own. The call then stays with whichever of the two sessions it was saved for first, and the start of the session between can move to the time of a copied row. The sum over all sessions stays right.
- **The row at which a branch began is not stored.** It is the last copied row. The [origin](#the-tables) of the branch names only the session.
- **A session that is known only from copies is incomplete.** When the original was deleted before it was read, the branch creates it with what was copied: without the calls of its rewound turns, and without any turn, request or title. No answer says so.
- **What was not understood in the copied files of the agents counts for the branch too**, because these [problems](#the-progress-of-a-file) belong to a file, and the file stands in the folder of the branch. For the same reason, an unknown row among the copies in the main transcript of a branch counts as not understood for both sessions.
- **A branch has no initial prompt and no turn 1 of its own, unless the user rewinds it to its first prompt.** Its first prompt otherwise goes on with the numbers of the original. After such a rewind, the new prompt has the number 1 again and becomes turn 1 and the initial prompt of the branch. This is inferred from the rewind that was seen in an original. None was seen in a branch.

A copied row that does not say so, or not in a form that can be read, counts as a row of the session that it names. When that is the branch, each row stays with the session that it was first saved for, and the branch gets turns and a start of its own from the copied rows.

### The progress of a file

A file is known by an ID and not by its path, because Claude Code moves a transcript when its session enters a worktree. The ID is a text that the store does not interpret. Beside the path and the number of bytes read, the progress holds a hash of the bytes just before that point, whether the point lies inside a line that is too long to be read, the number of rows before it, and the turn that was running there with its conversation. With the turn, the reading can go on in the middle of one.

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

[What the session API costs](0013-session-api.md#what-it-costs) with the pricing of each call was measured on its own.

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
