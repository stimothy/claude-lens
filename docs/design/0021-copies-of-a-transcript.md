---
id: "0021"
title: Copies of a transcript
description: "What Claude Code copies when a session is branched, whose a copied row is and what it gives to the history, what a branch says of the session that it was made of, and which limits are known."
createdAt: 2026-12-26T10:57:09Z
updatedAt: 2026-12-26T21:10:51Z
---

# Copies of a transcript

A branched session begins with rows that another session has already written. This document says what becomes of them in the history. It was split from [Session store](0009-session-store.md), which has the tables and the rules for every other row. [Ingestion](0011-ingestion.md#what-each-row-becomes) carries out what is described here for a copied row.

## What Claude Code copies

When a session is branched, Claude Code begins the transcript of the new session with copies of rows of the original. It copies the rows of the conversation as it stood, without the turns that a rewind had left behind and without the rows that have no ID, such as requests and titles. A copied row keeps its `uuid`, its `parentUuid`, its time and the IDs of its call and its tools, but it names the branch as its session. It also gets the field `forkedFrom` with the session and the `uuid` of its original, by which the reader [knows it](0007-transcripts.md#copied-rows).

No row says in so many words where the branch began: it is the last row with `forkedFrom`. The first own rows of the branch name the original as the session that it derives from, and its first own prompt goes on with the numbers of the copied turns. The original gains nothing that names the branch.

**The files of the agents** are copied into the folder of the branch as they are, byte for byte, and their rows go on naming the original.

This was read from one session and its branch, which Claude Code 2.1.358 wrote. Not seen were a branch of a branch, a branch from an earlier place or one made while an agent ran, a session that was left and resumed, and a copy that any other version of Claude Code wrote.

## What a copied row gives

**A copied row belongs to the session that it was copied from**, and is saved under the ID that it has there. A call therefore counts for the session that made it, once and whichever of the two files is read first. The branch shows only what it did itself, and starts with its first own row.

**A copied row gives nothing that is known by its place in a file**, because the branch holds only a part of the original:

- It starts no turn and names none. The turn that is running for the rows of the branch goes on, and the [turns of the branch](0022-turns-of-a-conversation.md) are counted from its own prompts alone. A rewind to before the place where it began is therefore counted on like any other.
- It says nothing about the type of an agent.
- It gives a start only where none is stored. When the branch is read alone, the first copied row in the file gives it, and not the earliest one. The times of a transcript do not only grow, so with the earliest one the start would depend on where the reading was cut.

Everything else of a copied row is saved like that of any other row. It says the same as the original, so nothing changes when one replaces the other. The count of the turns relies on this too: whether the original was rewound is seen from [the row that a prompt follows](0022-turns-of-a-conversation.md#in-a-main-conversation), and the copy of the prompt can be what the history has of it. A copy with the same `uuid` that named another row there would hide a rewind. In the branch that was read, every copy named the row that its original follows.

A copied row whose `forkedFrom` names another `uuid` than its own has an ID of its own. The row that it follows is then a row of the branch, so it does not say which row its original follows, and the message keeps what the original said. No real file had this shape.

The rows in the copied files of the agents say the same twice. The branch keeps rows of the table `agent` for these files, and none of them [counts as an agent that it has started](0009-session-store.md#which-agents-a-session-has-started).

## What a branch says of itself

A branch shows fewer calls than the conversation that its user remembers, so [its page](0016-session-pages.md#a-branch) names the session that it was branched from. This follows from the [origins](0009-session-store.md#the-tables) that the first own rows of the branch name, and not from the copies.

**An origin makes a session a branch** when it is another session and Claude Code says `branch` or `fork` of it, the two words that were seen in a branch. The two come one after the other for the same original, and the history keeps the last one. A session that names itself went through a compaction. What any other word means [is not known](0007-transcripts.md#sessions-that-a-session-derives-from), so a session with such an origin is not called a branch. Should a session ever name several originals, the one in the later row of its file holds. Between several in one row the order is not kept, so the ID that sorts first is taken, which can be the wrong one. No such transcript was seen.

**A branch of a branch names the session between**, because each branch names the session that it was made of. Its page leads to that one, whose page leads on to the first original. No real branch of a branch was seen, so this follows from what a branch of an original writes.

The history has the original as soon as anything was saved for it, and a copied row is enough for that. An original whose own transcript was never read therefore has a page too, with the [limits below](#known-limits). Only when no row of it was saved either does its ID stand on the page of the branch without a link.

## Known limits

These limits are known:

- **A branch of a branch can make the order count.** It is not known which session its copies name. When they name the first original, the order changes nothing. When they name the session between, a row that this one had copied itself is taken for a row of its own. The call then stays with whichever of the two sessions it was saved for first, and the start of the session between can move to the time of a copied row. The sum over all sessions stays right.
- **The row at which a branch began is not stored.** It is the last copied row. The [origin](0009-session-store.md#the-tables) of the branch names only the session.
- **A session that is known only from copies is incomplete.** When the original was deleted before it was read, the branch creates it with what was copied: without the calls of its rewound turns, and without any turn, request or title. No answer says so.
- **What was not understood in the copied files of the agents counts for the branch too**, because these [problems](0009-session-store.md#the-progress-of-a-file) belong to a file, and the file stands in the folder of the branch. For the same reason, an unknown row among the copies in the main transcript of a branch counts as not understood for both sessions.
- **A branch has no initial prompt and no turn 1 of its own, unless the user rewinds it to the first prompt of all before sending any other prompt in it.** The new prompt then has the number 1 and nothing that it could be counted on from, so it becomes turn 1 and the initial prompt of the branch. After a prompt of the branch's own, which goes on with the numbers of the original, the same rewind only starts the next turn. This is inferred from the rewind that was seen in an original. None was seen in a branch.
- **A copied row that does not say so,** or not in a form that can be read, counts as a row of the session that it names. When that is the branch, each row stays with the session that it was first saved for, and the branch gets turns and a start of its own from the copied rows.

## How it is tested

Made-up transcripts of a session, its branch and a branch of that one, in the shape that was seen, are [read in every order and with a stop at every place](0011-ingestion.md#how-it-is-tested). What a branch says of itself is asked of a running server that has read such transcripts: with an original that was read, with one that is read later than the branch, and for a session that names only itself.
