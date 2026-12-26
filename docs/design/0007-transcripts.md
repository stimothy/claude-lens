---
id: "0007"
title: Transcripts
description: "What the rows of Claude Code's transcripts look like, which typed facts the server reads from them, and what happens to a row or a field that it does not know or cannot read."
createdAt: 2026-12-24T08:07:27Z
updatedAt: 2026-12-26T13:21:12Z
---

# Transcripts

Claude Code writes the main conversation of a session as a transcript, a file with one JSON object on each line. Every agent of the session has a transcript of its own. Everything that claude-lens shows comes from these rows. The topic `transcripts` in `packages/server/src/transcripts/` turns one row into a typed fact. This part of the topic opens no file and saves nothing: it gets a line and answers with what the line says. [Following transcripts](0008-following-transcripts.md) describes the part that finds the files and reads their lines. The topic also reads the text of the small file that Claude Code keeps beside the transcript of an agent, as [Agents and their parents](#agents-and-their-parents) describes.

The format is internal to Claude Code and changes between versions. What this document says of it was read from the transcripts of versions 2.1.351 to 2.1.358. Every example is made up.

A row that is read wrongly becomes a wrong number on a chart. The reading is therefore strict about what it understands, and it reports what it does not.

## Reading a row

The function `readRow` takes a line and gives one of four answers. The following diagram shows how it gets to each.

```mermaid
flowchart TD
    line["The caller hands readRow a line"] --> object{"Is it a JSON object with a type?"}
    object -->|no| error["readRow throws UnreadableRowError"]
    object -->|yes| known{"Does readRow know the type?"}
    known -->|no| unknown["readRow returns unknownRow with the type"]
    known -->|yes| checked{"Are the fields it needs there and well formed?"}
    checked -->|no| error
    checked -->|yes| holds{"Does this type of row hold a fact?"}
    holds -->|yes| fact["readRow returns the fact, its context and its unknown parts"]
    holds -->|no| nofact["readRow returns noFact with its unknown parts, and with the context if the row has one"]
```

- **A fact** is what the history needs of the row. The section [The facts](#the-facts) lists them.
- **No fact** means that the type is known and nothing is read from it. It is recognized and nothing more. [Rows that wait for a later change](#rows-that-wait-for-a-later-change) lists those that hold something of use.
- **An unknown row** is an ordinary outcome, because a new version of Claude Code can add a type at any time.
- **An unreadable row** is a failure, so it is thrown. The caller can count it and go on with the next row, because every row is read on its own. No line makes `readRow` throw anything else.

A row that is refused today may be readable by a later version of the reading. A later version may also read more from a row that is read today. A file therefore has to be read again when the reading has changed, and [Following transcripts](0008-following-transcripts.md#what-the-caller-has-to-do) says how.

The checks use the package zod. The folder `rows/` holds what all readers share. Its subfolders hold the readers and their facts by what the rows are about: `calls/` for calls, tools, requests and errors, `conversation/` for prompts, turns, compactions and recaps, and `session/` for what belongs to a session as a whole. The file of a reader holds the schema of its kind of row, the names of the fields that such a row is known to have, and the function that turns it into its fact.

### Unknown fields

A row that gives a fact can have a field that the reading does not know. The fact still holds, and the field is listed beside it in `unknownParts`. The names are compared at the top level of the row, in its `message` and everywhere in the `usage` of a call, because a new field there may change what a call costs. They are also compared in what a row says of its original, a worktree, a compaction, a queued message, a session that it derives from or the total of a model. Inside the content of a message only the types of the blocks are compared, and nothing is compared inside the input or the result of a tool or the origin of a prompt.

An unknown part is named by its path, such as `message.usage.iterations[].new_field`, and never by its value. The brackets stand for any place in a list. The same new field therefore has the same name in every row, and a caller that counts by name sees one new field and not thousands of problems.

A field that every known row has can also be missing without making the row useless. It is then `null`, and its path is listed among the unknown parts too. This holds for the branch, the version and the entry point of a context, for the block index of a call and for the branch of a worktree. It also holds for the figures of a compaction, the duration of a turn and whatever else a section below says is reported when it is missing. A field that only some rows have, such as the skill that a call follows, is `null` without a report.

A known field can also hold something unexpected, such as a number where a text was. A call was paid for, so this makes its row unreadable only when the call cannot be told apart or priced without the field. These fields are the session, the `uuid`, the time, the folder, the ID of the call, its model, its token counts, and the speed, the place, the tier and the web searches that its price depends on. Every other field that is read from a call is then `null` and reported by its path. The fields of the context are read this way in every kind of row. Where a field of another kind of fact is malformed, its row is unreadable unless a section below says otherwise.

A row without a fact can have unknown parts as well, but only what is missing or wrong in its context is listed there. Its other fields are not compared with the known ones.

Two known fields of the usage are also listed when they hold something that was never seen, because it may be billed apart from the token counts: `iterations` with more than one entry or with another type than `message`, and `fallback_credit` with anything in it. Such a call is still read.

What is unknown in the usage puts the price of a call in doubt. The fact of a call therefore carries these paths itself, in `unknownUsageParts`, so that they can be stored with the call.

When Claude Code adds a field, the reading reports it until its name is added to the known ones in the file of that row.

### What leaves a row

A transcript can hold secrets, and the history outlives it. A fact therefore carries figures, names and paths, and only three kinds of text: that of a prompt of the main conversation to which Claude Code gave the number 1, the titles of a session and its recaps. What Claude writes, what a tool is given and returns, the summary after a compaction and what any other message says stays behind in `readRow`. The small file of an agent adds a fourth kind, the description in which Claude says in a few words what the agent is for, as a title does for a session. It is taken [from this file alone](#agents-and-their-parents), and stays behind in the input of the tool call that started the agent. What else the file says as a text, such as the folder of a worktree, is not handed on. [Prompts and turns](#prompts-and-turns) says which text of a prompt the history keeps.

This also holds for errors. `UnreadableRowError` names the type of the row and the paths of the fields that could not be read, each once, but no other value. For a line that is not JSON it hands on no cause, because the error of the JSON parser quotes the line.

The type of a row, its subtype and the name of an unknown field come from the row as well, so a text could stand there. Each is handed on only when it is a short name: at most 64 letters, digits, underscores, hyphens and dots. Otherwise `<withheld>` takes its place. This guard stands in the topic `disclosure`, because the code of an error and the name of a function in a stack [pass through it too](0012-http-server.md#what-is-logged-of-an-error). In a row, the same guard holds for the name of a tool, the kind of a part of a result, the trigger of a compaction, the origin of a prompt or a queued message, the two sources of a prompt, the name of a model in a cost total, and the type and the way in which a session derives from another.

When a name that a fact carries is withheld, its field is also reported among the unknown parts, by its path, so that it shows while the transcript still exists.

The skills and agents of a plugin carry the name of the plugin in front, as in `bakery:knead`. The name of a skill or of a type of agent may therefore have up to three parts with a colon between them, and each part has to pass the guard on its own. Claude Code can also list a skill with a path in front, as in `apps/shop:knead`. The slash does not pass, so such a name is withheld.

The skill of a tool call is the one value that leaves the input of a tool. It is taken only from a call of the tool `Skill`, only from the field `skill`, and only through this guard. The keys inside an input and inside `toolUseResult`, which is what Claude Code recorded of a result, are data of the tool as well. No path below them is ever reported: a skill that cannot be read is reported as `message.content[].input`, and the ID of a started agent, the only value read from `toolUseResult`, as `toolUseResult`.

The guard stops sentences, but not a secret that itself looks like a short name.

## The context of a row

A row of the conversation says where it belongs: its session, its agent, its time, the folder, the Git branch, the version of Claude Code and how that was started. It also names itself, by its `uuid`, and the row that it follows. The agent comes from the field `agentId`. The field `isSidechain` says whether a row belongs to an agent, and the context carries both. In every row that was seen the two agree. A row in which they do not agree is still read, since its call was paid for, and `agentId` is reported. A missing or malformed `isSidechain` is `null` and reported, and so is a malformed `agentId`. A row belongs to the main conversation for certain only when `isSidechain` is `false`, `agentId` is `null` and `agentId` is not among the unknown parts. For any other row without an `agentId`, the path of its file names the agent, if the file is one of an agent and the row names the session of the file. The [session store](0009-session-store.md#whose-a-row-is) keeps to this order, and says what becomes of a row that no agent can be named for. The session, the `uuid`, the time and the folder have to be there, or the row is unreadable, also when it holds no fact. The branch, the version and the entry point may be missing.

The branch is what Claude Code writes, and that is often `HEAD`, which names no branch.

This context is handed out beside the fact, and for a known row without a fact too. In the transcript of a main conversation, the first row with a folder is one without a fact, and the folder in which a session started is what its project is worked out from.

### Copied rows

When Claude Code branches a session, it [copies rows](0021-copies-of-a-transcript.md) into the transcript of the branch. A copy names the branch in `sessionId` and has one more field, `forkedFrom`, with the `sessionId` and the `messageUuid` of the row that it was copied from. The context of a copied row gives this session and this `uuid` as its own and is marked with `isCopy`, so whoever saves the fact needs no rule for the owner.

In every copy that was seen, `messageUuid` was the `uuid` of the row itself. When the two differ, `forkedFrom.messageUuid` is reported. The `parentUuid` then names a row of the branch too, so the context has `null` there. A `forkedFrom` that lacks one of its two values or is malformed is reported, and the row counts as one of the session that `sessionId` names.

The rows of calls also get the field `requestSessionId`, which names the original as well. It is known and not read.

### Rows outside the conversation

Requests and the rows about the session as a whole, such as those of titles and worktrees, are not part of the conversation. They have no context, and their facts name the session themselves. The types say so too: a `ConversationFactReading` always has a context, and a `StandaloneFactReading` has `null` in its place.

## The facts

| Fact | Read from | Says |
| --- | --- | --- |
| Call | `assistant` | An API call that was answered, with its tokens and all else that its price depends on |
| Tool results | `user` with a tool result | Which tool calls were answered, whether they failed, how long the results are and which agent they started |
| Request | `api-request` | A request that was sent, whether or not an answer came |
| API error | `assistant` with `isApiErrorMessage` | That the API answered a request with an error, and which |
| Prompt | `user` without a tool result | Who sent a prompt, how it came in and which turn Claude Code gave it |
| Queued message | `attachment` of the type `queued_command` | That a message arrived while Claude was working, and who sent it |
| Turn end | `system/turn_duration` | When a turn of the main conversation ended and how long it took |
| Compaction | `system/compact_boundary` | What set a compaction off and what it dropped |
| Recap | `system/away_summary` | What Claude Code told a user who was away |
| Worktree | `worktree-state` | Which worktree the session works in, or that it works in none |
| Main agent | `agent-setting` | As which type of agent the main conversation runs |
| Derived from | `derived-from` | Which sessions Claude Code says that this one derives from |
| Title | `ai-title`, `custom-title` | The title that Claude Code or the user gave the session |
| Cost total | `cost-state` | What the session has cost by Claude Code's own count |

### Calls

A shortened row of a call looks like this:

```json
{
  "type": "assistant",
  "requestRef": "00000000-0000-4000-8000-000000000003",
  "apiBlockIndex": 0,
  "effort": "high",
  "timestamp": "2026-01-15T10:00:00.000Z",
  "message": {
    "id": "msg_made_up_1",
    "model": "claude-example-1",
    "stop_reason": "end_turn",
    "content": [{ "type": "text", "text": "The oven is warm." }],
    "usage": {
      "input_tokens": 1000,
      "output_tokens": 300,
      "output_tokens_details": { "thinking_tokens": 120 },
      "cache_read_input_tokens": 8000,
      "cache_creation_input_tokens": 500,
      "cache_creation": { "ephemeral_5m_input_tokens": 400, "ephemeral_1h_input_tokens": 100 },
      "speed": "standard",
      "inference_geo": "global",
      "service_tier": "standard",
      "server_tool_use": { "web_search_requests": 0 }
    }
  }
}
```

Claude Code writes one call as several rows, one for each block of the answer, and each repeats the usage of the whole call. Facts with the same `messageId` are the same call, so their figures must never be added up. Only the block and the time differ between them. The [session store](0009-session-store.md#what-comes-again) puts them together and takes the earliest time among them as the time of the call.

The ID of the call and its model have to be there. The stop reason and the ID of the request are `null` when the row does not say them, and so is the block index, which is then also reported as unknown. A call is not refused for lacking its block index, because no money depends on it.

The token counts have to be there, and the two kinds of cache write have to add up to their total. Otherwise the row is unreadable, because a call that is missing and counted as a problem does less harm than one with a wrong number. A call that wrote nothing to the cache may leave the two kinds out, since both are then zero. When the sum fails, the error also names the unknown fields beside the two kinds, because a new kind of cache write is the likeliest cause.

The speed, the place of processing, the service tier, the number of web searches, the effort and the thinking tokens are `null` when the row does not say them. A value that was never seen is passed on as it is. Whether a call has a price with it, or without a value that is missing, is for `priceCall` to say, as [Pricing](0005-pricing.md#the-price-of-a-call) describes.

A call also says which type of agent made it and which skill Claude was following. Every row of an agent's call names the type, so a missing one is reported there.

### Tool calls and their results

A block of the type `tool_use` in the content of a call is a tool call, and the fact of the call lists it. Each row of a call holds another block, so the tool calls of its rows can be added up, unlike its figures.

A tool call and its result share an ID, which both facts call `toolUseId`. The result comes in a `user` row of its own, and one row was only ever seen to hold one result. A tool call without a result was stopped or is still running.

Neither carries text, only sizes, which are there to estimate how much of the context a tool takes up:

- The **size of an input** is the `length` of the string that `JSON.stringify` makes of it, without indentation. The braces, the quotes and the names of the fields count as well. An input that is nested too deep to be written this way has no size, and `message.content[].input` is reported.
- The **size of a result** is the `length` of its text. When the result is a list of parts, the lengths of its text parts are added up. Its other parts, such as an image, are counted by their kind and not measured, because the size of an image says little about its tokens. A text part without its text counts as zero and is reported as `message.content[].content[].text`. A result without any content has the size `null`, and `message.content[].content` is reported.

JavaScript counts a `length` in UTF-16 code units, so `é` counts as one and most emoji as two.

Whatever is wrong with its content, a call is never refused for it, because its tokens are money. A tool call without an ID is left out, a missing name, input or skill is `null`, and each is reported by the path of the nearest field that is not data of a tool, such as `message.content[].id`. A type of block other than `text`, `thinking` and `tool_use` was not seen. It may be a new way to call a tool, so it is reported as `message.content[].type`. These parts say nothing about the price of the call and are not among its `unknownUsageParts`. The row of a result has no tokens to lose, so it is refused when a result lacks its `tool_use_id` or a field of a result is malformed.

### Agents and their parents

A tool call of the name `Agent` starts an agent, and its result names the agent in `toolUseResult.agentId`. The row of the result stands in the transcript of the parent. The link therefore reads like this: the context of the row names the parent, or no agent for the main conversation, `toolUseId` names the tool call, and `startedAgentId` names the agent that was started. `startedAgentId` can be trusted only when the tool call has the name `Agent`, because another tool could return a field of the same name. The [session store](0009-session-store.md#the-type-of-an-agent-and-its-parent) keeps both, so that whoever looks for the parent can check it. The field belongs to the row and not to a result, so it is dropped and reported when the row holds anything beside the one result, and also when it does not look like a short name. A block that is no result was never seen there. It could be a new way to answer a tool call, so it is reported as `message.content[].type`.

An agent can start agents itself. Their transcripts stand in the same folder as its own, and the link looks the same: the result stands in the transcript of the agent that started the other one. The small file described below names that agent a second time, in `parentAgentId`. This is known and not read, because the tool call already tells the parent.

The result of an agent that runs in the foreground arrives only when the agent has finished, and perhaps never when it was interrupted. Claude Code also keeps a small file beside the transcript of each agent, named like it with the ending `.meta.json`. It was also seen beside agents that had not finished. The function `readAgentFile` is handed the text of this file, which [the follower finds and hands on](0008-following-transcripts.md#which-files-are-followed). The `AgentFileReading` that it returns holds the type of the agent, its description, the ID of the tool call that started it and its depth, where 1 means that the main conversation started it. The agent that made this tool call is the parent. The file names neither its own agent nor its session, so the caller takes these from the path, as the follower gives them with the text. A field that is missing or not known is reported, and a text that is no JSON object or has a malformed field makes the function throw `UnreadableAgentFileError`. Only a malformed description is reported like a missing one, because the rest of the file still tells who started the agent. All 441 files that were read had a description, of 17 to 52 characters, and each was the same as in the input of the tool call that started the agent.

### Failed calls

A request and the call that answers it share an ID: the `id` of the one is the `requestRef` of the other, and both facts call it `requestId`. A request that no call answers has failed, was stopped or is still running. One row cannot tell this, so the facts only carry the link.

The row of an API error is an assumption. No such row was among those that were read. According to public reports, it is an `assistant` row with `isApiErrorMessage` set to `true`, the model `<synthetic>` and a short name in the field `error`. The reading follows these reports, and it has to be checked against a real row once one appears. Until then, three rules keep a wrong assumption from doing harm:

- Such a row never counts as a call. Neither does another `assistant` row with the model `<synthetic>`, which is reported as an unknown row of the type `assistant/<synthetic>`.
- The name of the error is taken only when it consists of lower-case letters and underscores, starts with a letter and has at most 64 characters. Anything else is reported as the unknown part `error`, because it may be a message with words of the session in it.
- The fact has no place for tokens. The reading therefore looks at seven counts in the usage: the four totals of the tokens, the two kinds of cache write and the web searches. When one of them is above zero or malformed, `message.usage` is reported as an unknown part, and the row stays an API error. The other known fields of the usage are not looked at, and an unknown field in it is reported by its own path.

`system` rows about errors were not seen either and are reported as unknown.

### Prompts and turns

Claude Code numbers the turns of a main conversation itself, in the field `turnPosition` of a prompt. A prompt without that field belongs to the running turn. The field is an object with two whole numbers:

- **`turnIndex`** is the number of the turn. It says [how deep the turn stands in the conversation](#a-rewind), counted from 1, and not how many turns there were.
- **`promptIndex`** says how many prompts of the user the conversation has up to and including this turn, without those that were rewound.

The fact hands on both, and the history keeps both. The turns are counted from `turnIndex` alone, and wherever this document speaks of the number of a prompt or a turn, it means this one. When either of the two is missing or malformed, the row is unreadable. A `turnIndex` above 1,000,000 [makes the row unreadable](0022-turns-of-a-conversation.md#a-prompt-that-cannot-be-read) too. The summary that Claude Code writes after a compaction has the field too, but there it repeats the position of an earlier turn. The fact of a summary therefore has no turn position, so that no turn can start at it by mistake.

The transcript of an agent has no turn positions. The fact and its context carry what the start of a turn can be worked out from: the origin of the prompt, what wrote the row and the row that it follows.

A prompt with the number 1 hands on its text only when its row says that it is not of an agent, with `isSidechain` set to `false` and no `agentId`. A row that leaves this open is read without the text, and what it lacks is reported. Every such prompt that was seen says it. The text consists of the blocks of the type `text`, the only type that was seen in a prompt. Another type is reported as `message.content[].type`, and a block without its text as `message.content[].text`.

A message that arrives while Claude is working often has no `user` row. It is an attachment of the type `queued_command`, and unless it was [handed down](#prompts-handed-down-to-an-agent), its fact is a **queued message** and not a prompt, so that nothing takes it for the start of a turn. It carries its origin, but not its text. A missing origin is `null`, and `attachment.origin` is reported.

The time in the context of such a row is when the message arrived. It lies before the time of the row above it in the file, because Claude is handed the message later. The attachment can hold a `timestamp` too. It was there in 1,005 rows and always equal to the time of the row, so it is not read. The 37 messages from the parent of an agent had none. Their rows were written within two seconds after a tool result, so their time is when the agent was handed the message, and when it arrived is not known.

A later message from the parent of an agent has the origin `coordinator` and comes in either form. In the transcripts that were read, 157 of them came as a `user` row, each after the agent had finished a turn, and 33 as a queued message, each inside a running turn. The reading hands on the kind of the fact and its origin, with the time in the context, and does not say which message starts a turn.

When a turn of the main conversation is over, Claude Code writes a row with its duration. The fact is a **turn end**. It names no turn, so it belongs to the one that was running at that place in the file. A turn that was cut off may have none.

The origin is Claude Code's own word, such as `human`, `peer` or `task-notification`. Where a prompt has no origin of its own, the fact takes the one that Claude Code gives to the turn.

Several prompts can have the same position: after a rewind, and in one pair of prompts that arrived within milliseconds of each other. One row cannot show whether it is the first of them. [The ingestion](0022-turns-of-a-conversation.md) puts the rows together and finds which prompt starts a turn, and with which number. The fact carries an `initialText` for every prompt with the number 1 whose row says that it belongs to the main conversation, and the history keeps only [that of the prompt that starts turn 1](0009-session-store.md#the-initial-prompt).

### A rewind

When the user rewinds a conversation, Claude Code removes nothing from the transcript. The rewound rows stay where they stood, with their calls, and Claude Code's own cost total counts these calls too. The new prompt follows the row that the rewound prompt followed, and it gets the same `turnPosition` with an `uuid` of its own. The prompt after it goes on from there. The only other mark is a `last-prompt` row with `explicit` set to `true` further down, which [is not read](#rows-without-a-fact).

**A compaction does not lower the number,** so a smaller one tells a rewind. In 14 other real transcripts of main conversations, which held no rewind, with 841 prompts and 25 compactions, the number never went down and never came back after another turn.

The rewind was read from one session of Claude Code 2.1.358, which was rewound to its first prompt. Not seen were a rewind to a later prompt or of the last turn alone, one that also restores the code, one across a compaction, and one after which the user ran a command before sending the new prompt. The new prompt then probably follows the output of the command, and [the rewind can be missed](0022-turns-of-a-conversation.md#in-a-main-conversation).

### Prompts handed down to an agent

The transcript of an agent can begin with earlier prompts of the user, which Claude Code hands down to the agent, and the same prompts can come again further down. They are attachments of the type `queued_command` too, with the field `forwardedIntent`. Nobody sent them to the agent as a message, and their time is when the user wrote them, before the agent ran.

Such a row is known and gives no fact. Its reading has no context either, so that nobody takes its time for the start of the agent. What the context would lack is still reported.

### Compactions and recaps

The row of a compaction marks where Claude Code replaced the conversation with a summary. It says what set the compaction off, such as `auto` or `manual`, how many tokens there were before and after, how many all compactions so far have dropped, and how long it took. The figure for after leaves out the system prompt and the tools. A missing figure is `null` and reported, and the row is still a compaction, since it says when it happened. Whether the summary was prepared ahead of time is only said of some, so its absence is not reported.

The context of such a row has no `parentUuid`, as if a new conversation began. The row that it really follows is in `followsUuid`, which comes from `logicalParentUuid` and is `null` and reported when that is missing.

A recap is a short text for a user who was away. It is handed on as it was written, also when it ends with a hint of Claude Code about its settings.

### Worktrees

The fact of a worktree names the folder that the session was in before it first entered one, beside the path, the name and the branch of the worktree. It takes that folder from `preEnterOriginalCwd`. The branch is `null` when the row names none, and it is then reported as unknown, because the link to the project matters more. The other three have to be there. The field `originalCwd` looks alike, but can itself be a worktree when a session moves from one to the next.

### The agent of the main conversation

The main conversation can run as a type of agent, just as a subagent does. Claude Code then repeats this type in `agent-setting` rows without a time, so the last one in the order of the file holds.

### Sessions that a session derives from

The row `derived-from` lists sessions, each with an `id`, a `type` and a `via`. The fact hands on this list and interprets nothing. Two kinds were seen. After a compaction, the list holds one entry with the session's own ID and the `via` `compact`. A branched session names the one it was made of, first with the `via` `branch` and then in a second row with `branch` and with `fork`. What any other value means is not known.

An entry whose `id` is missing or does not look like a short name is left out and reported as `sessions[].id`. A missing or withheld `type` or `via` is reported, and the entry stays.

### Titles

A session can have a generated title and one that the user chose, and the fact says which it is. Claude Code writes both again and again without a time, so the last one of each kind in the order of the file is the title.

### Cost totals

Claude Code keeps its own count of what a session has cost, for all models together and for each, with its agents and the requests that the transcript does not list as calls. The tool can compare its own figures with it. Each row holds the whole total again, so totals are never added up, and the last one in the order of the file is the newest. `countedSince` is the time at which Claude Code began to count. It stayed the same through every session that was seen, so another start would show that the count began anew.

Like a call, a total is refused when a cost or a token count is missing, or when the cache writes of a model do not add up. The start, the thinking tokens, the web searches and the mark for a model without a known price are `null` and reported when they are missing. A model whose name does not pass the guard keeps its figures, with `null` in place of its name, and that is reported. Nobody can then take two such models for one by their name. A path in a total holds the name of the model through the same guard, as in `modelUsage.claude-example-1.costUSD`.

## Rows without a fact

Most of the known rows that give no fact hold nothing that the history needs, such as attachments and `system/local_command`, the row of a command that Claude Code carries out itself. Claude Code marks a rewind with `explicit` in a `last-prompt` row. This row has no context and its fields are not compared, so the mark is neither read nor reported.

## Rows that wait for a later change

These rows are known and give no fact, but hold something that a later change may want:

| Row | Holds |
| --- | --- |
| `pr-link` | A pull request that belongs to the session: its number, repository and address |
| `relocated` | The folder that the session moved to |
| `call-started` | When a tool call of the main conversation began to run, with its ID and its input |

## Rows for tests

The helper `rows/row-builders.test-helper.ts` makes made-up rows for the tests of every topic, and `agents/agent-file.test-helper.ts` makes the file of an agent. Most of its functions make a whole row, and a few make a part of one. Those for the main conversation have every field that the real rows of their kind always have. A test changes only the fields that it is about. A field that is set to `undefined` is left out. The function `rowLine` turns a row into its line.

No test reads a real transcript, so no check notices when the format of Claude Code moves away from the made-up rows. The unknown rows, the unknown parts and the unreadable rows are what shows it.
