---
id: "0007"
title: Transcripts
description: "What the rows of Claude Code's transcripts look like, which typed facts the server reads from them, and what happens to a row or a field that it does not know or cannot read."
createdAt: 2026-12-24T08:07:27Z
updatedAt: 2026-12-24T08:08:27Z
---

# Transcripts

Claude Code writes each session as a transcript, a file with one JSON object on each line. Everything that claude-lens shows comes from these rows. The topic `transcripts` in `packages/server/src/transcripts/` turns one row into a typed fact. It opens no file and saves nothing: it gets a line and answers with what the line says.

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
    holds -->|no| nofact["readRow returns noFact with the context"]
```

- **A fact** is what the history needs of the row. The section [The facts](#the-facts) lists them.
- **No fact** means that the type is known and nothing is read from it. Some of these rows hold things that the tool does not read yet, among them the titles, the recaps, the compactions, the tool results and Claude Code's own cost totals. They are recognized and nothing more.
- **An unknown row** is an ordinary outcome, because a new version of Claude Code can add a type at any time.
- **An unreadable row** is a failure, so it is thrown. The caller can count it and go on with the next row, because every row is read on its own.

The checks use the package zod. Each file in `rows/` holds the schema of one kind of row, the names of the fields that such a row is known to have, and the function that turns it into its fact.

### Unknown fields

A row that gives a fact can have a field that the reading does not know. The fact still holds, and the field is listed beside it in `unknownParts`. The names are compared at the top level of the row, in its `message` and everywhere in the `usage` of a call, because a new field there may change what a call costs. Nobody looks inside the content of a message, the result of a tool or the origin of a prompt.

An unknown part is named by its path, such as `message.usage.iterations[].new_field`, and never by its value. The brackets stand for any place in a list. The same new field therefore has the same name in every row, and a caller that counts by name sees one new field and not thousands of problems.

Two known fields of the usage are also listed when they hold something that was never seen, because it may be billed apart from the token counts: `iterations` with more than one entry or with another type than `message`, and `fallback_credit` with anything in it. Such a call is still read.

When Claude Code adds a field, the reading reports it until its name is added to the known ones in the file of that row.

### What leaves a row

A transcript can hold secrets, and the history outlives it. A fact therefore carries figures, names and paths, and only one text of the session: the initial prompt. What Claude writes, what a tool returns and what every later prompt says stays behind in `readRow`.

This also holds for errors. `UnreadableRowError` names the type of the row and the paths of the fields that could not be read, but no value. For a line that is not JSON it hands on no cause, because the error of the JSON parser quotes the line.

## The context of a row

A row of the conversation says where it belongs: its session, its agent, its time, the folder, the Git branch and the version of Claude Code. It also names itself and the row that it follows. This context is handed out beside the fact, and for a known row without a fact too. In the transcript of a main conversation, the first row with a folder is one without a fact, and the folder in which a session started is what its project is worked out from.

Requests and worktree rows are not part of the conversation. They have no context, and their facts name the session themselves.

## The facts

| Fact | Read from | Says |
| --- | --- | --- |
| Call | `assistant` | An API call that was answered, with its tokens and all else that its price depends on |
| Request | `api-request` | A request that was sent, whether or not an answer came |
| API error | `assistant` with `isApiErrorMessage` | That the API answered a request with an error, and which |
| Prompt | `user`, unless it holds a tool result | Who sent a prompt, how it came in and which turn it starts |
| Worktree | `worktree-state` | Which worktree the session works in, or that it works in none |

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

Claude Code writes one call as several rows, one for each block of the answer, and each repeats the usage of the whole call. Facts with the same `messageId` are the same call, so their figures must never be added up. Only the block and the time differ between them.

The token counts have to be there, and the two kinds of cache write have to add up to their total. Otherwise the row is unreadable, because a call that is missing and counted as a problem does less harm than one with a wrong number. A call that wrote nothing to the cache may leave the two kinds out, since both are then zero.

The speed, the place of processing, the service tier, the number of web searches, the effort and the thinking tokens are `null` when the row does not say them. A value that was never seen is passed on as it is. Whether a call can be priced with it is for the topic `pricing` to say.

### Failed calls

A request and the call that answers it share an ID: the `id` of the one is the `requestRef` of the other, and both facts call it `requestId`. A request that no call answers has failed, was stopped or is still running. One row cannot tell this, so the facts only carry the link.

The row of an API error is an assumption. No such row was among those that were read. According to public reports, it is an `assistant` row with `isApiErrorMessage` set to `true`, the model `<synthetic>` and a short name in the field `error`. The reading follows these reports, and it has to be checked against a real row once one appears. Until then, two rules keep a wrong assumption from doing harm:

- Such a row never counts as a call. Neither does another `assistant` row with the model `<synthetic>`, which is reported as an unknown row of the type `assistant/<synthetic>`.
- The name of the error is taken only when it consists of lower-case letters and underscores. Anything else is reported as the unknown part `error`, because it may be a message with words of the session in it.

`system` rows about errors were not seen either and are reported as unknown.

### Prompts and turns

Claude Code numbers the turns of a main conversation itself, in the field `turnPosition` of the prompt that starts one. A prompt without that field, such as a notification that arrives while Claude works, belongs to the running turn. The summary that Claude Code writes after a compaction has the field too, but there it repeats the number of an earlier turn. The fact of a summary therefore has no turn position, so that no turn can start at it by mistake.

The transcript of an agent has no turn positions. What starts a turn there follows from the origin of the prompt, from what wrote the row and from the row that it follows, and the fact and its context carry all three.

The origin is Claude Code's own word, such as `human`, `peer` or `task-notification`. Where a prompt has no origin of its own, the fact takes the one that Claude Code gives to the turn.

The text is carried only for the prompt that starts turn 1 of the main conversation.

### Worktrees

The fact of a worktree names the folder that the session was in before it first entered one, beside the path, the name and the branch of the worktree. It takes that folder from `preEnterOriginalCwd`. The field `originalCwd` looks alike, but can itself be a worktree when a session moves from one to the next.

## Rows for tests

The helper `rows/row-builders.test-helper.ts` makes made-up rows for the tests of every topic. Each function makes a whole row, with every field that the real rows of its kind always have, and a test changes only the fields that it is about. A field that is set to `undefined` is left out. The function `rowLine` turns a row into its line.

No test reads a real transcript, so no check notices when the format of Claude Code moves away from the made-up rows. The unknown rows, the unknown parts and the unreadable rows are what shows it.
