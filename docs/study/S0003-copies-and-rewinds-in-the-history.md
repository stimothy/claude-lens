---
id: "S0003"
title: Copies and rewinds in the history
description: "What Claude Code really writes for a rewind, a branched session and an agent that starts an agent, what the history gets wrong for them today, and the two changes that mend it without a migration."
createdAt: 2026-12-26T08:38:48Z
updatedAt: 2026-12-26T10:08:57Z
---

# Copies and rewinds in the history

## Request

Two gaps of the backlog waited for a look at real transcripts: [G0005](../backlog/G0005-turn-index-after-a-rewind.md), on the turn index after a rewind, and G0010, on copies of a transcript. The history was designed from 14 real transcripts, and none of them held a rewind, a branched session or an agent that started an agent. The Commander made a throwaway session with all three, and a Forgemaster read its transcripts, and nothing else, to see what Claude Code writes. Only the structure left its job folder: names of rows and fields, counts and positions.

The goal is a history that shows the same figures for such sessions in whatever order their files are read, with every call counted once, in the session that made it.

## Current state

The transcripts were written by Claude Code 2.1.358. The folder held an original session with a rewind and two agents, one started by the other, and a branch of that session.

**A rewind.** The turn index comes back. Two prompts that follow the same row both carry the index 1, and the prompt after the second carries 2 again. The index says how deep a prompt stands in the chain of the conversation, not how many prompts there were. Nothing is removed from the file: the rewound rows stay where they stood, with their calls. The only other mark is one `last-prompt` row with `explicit: true` and a `leafUuid` of zeros, which comes after the new prompt. Claude Code's own cost total counts the rewound calls, so they rightly count.

**A branch.** The new transcript begins with copies of the rows that lie on the chain that was active in the original. Rewound rows are not copied, and neither are the rows without a `uuid`, such as `api-request` and `cost-state`. A copy keeps its `uuid`, its `message.id`, the IDs of its tool calls and its time, but its `sessionId` names the branch. This is the worst case that G0010 describes. Each copy gains `forkedFrom`, with the session of the original and the row's own `uuid`, and a copied call gains `requestSessionId`. No row says where the copy branched off: it is the last row with `forkedFrom`. The branch's own rows begin with `derived-from` rows that name the original, and its first prompt counts on from the copied chain. The files of the agents are copied byte for byte, and their rows still name the original. The original gains nothing that names the branch. The folder held no resumed session.

**An agent that started an agent.** Its transcript lies beside that of the outer agent, in the same folder. Its small file names its parent by the tool call that started it and by a new field, `parentAgentId`, and gives a `spawnDepth` of 2. Each agent's transcript begins with the user's earlier prompts, handed down as `queued_command` rows with `forwardedIntent`, and these carry the time at which the user wrote them.

**What the tool makes of it.** The reader takes the file that was changed last first, as [Ingestion](../design/0011-ingestion.md) describes. A server that is started after a branch therefore reads the branch first, and a server that ran all the time has read the original first. [D0064](../decisions/2026-12-24.md) keeps a copied fact with its first owner, so the order decides. The table compares what was counted by hand with what the routes answered.

| | By hand | Branch read first | Original read first |
| --- | --- | --- | --- |
| Original, calls | 17 | 10 | 17 |
| Original, cost | $0.73 | $0.50 | $0.73 |
| Original, turns stored | 6 | 4 | 4 |
| Branch, calls of its own | 2 | 9 | 2 |
| Branch, cost of its own | $0.03 | $0.26 | $0.03 |
| Branch, turns stored | 1 | 5 | 5 |
| Branch, agents | 0 | 2 | 2 |
| Branch, start | Its first own row | The start of the original | The start of the original |

The sums over both sessions are right in both orders, and so are the titles. With the branch read first, the context and the last activity of the original are wrong as well, and the parent of its outer agent is not known. In both orders the rewind leaves two of the stored turns holding the calls of two turns each, and two prompts start no turn. An agent's start is too early, by 50 seconds here, because the forwarded prompts count as its first rows, and they count as messages to the agent though nobody sent one. Two `system/local_command` rows of the branch count as rows that were not understood. The reader does not know `forkedFrom`, `requestSessionId`, `forwardedIntent`, `parentAgentId` and `launchedWithDefaults`, and reports them as unknown parts. Nothing stopped the reading.

[Session store](../design/0009-session-store.md#copies-of-a-transcript) states today's limits. The copy in today's integration test names the original session in its rows, which no real copied row did.

## Approach

The two questions of this study are settled, by [D0136](../decisions/2026-12-26.md#d0136-a-branched-session-shows-only-its-own-calls-and-a-copied-row-belongs-to-the-session-it-was-copied-from) and [D0137](../decisions/2026-12-26.md#d0137-after-a-rewind-the-history-goes-on-counting-the-turns). A fresh Proofmaster attacked both suggestions, and several rules below changed through it.

**A copied row belongs to the session that it was copied from.** A row with `forkedFrom` is owned by the session that `forkedFrom` names, whatever its `sessionId` says, and is saved under the ID that `forkedFrom` gives for the row. This keeps the sense of D0064, that a call is counted once, and makes it independent of the order. The Forgemaster tried it by rewriting copies of the files so that the copied rows named the original: both orders then gave the same tables, with the figures counted by hand. A malformed `forkedFrom` is reported, and the row counts as the branch's own.

**A copied row gives nothing that is known by its place in a file.** It starts no turn and names none, and says nothing about the type of an agent. It gives a start only where none is stored. A branch lacks the rewound rows, so it would number a copied prompt differently from the original once turns are counted on, and the type of an agent is decided by the position of a row in its own file. This rule has not run. The first change tries it before anything else, on made-up files in both orders and cut between any two rows.

**Only agents of which a row was read are counted,** by one condition that every count, list, tree and statistic shares. A branch then no longer counts the two agents whose files were copied into its folder. It also corrects history that is stored already.

**A forwarded prompt is no message.** A `queued_command` with `forwardedIntent` becomes a row without a fact, and says nothing about when the agent started.

**After a rewind the history goes on counting.** The number of a turn is an order within one conversation and no name, and Claude Code's own index stays with the message. Within the own conversation of a file's session, a prompt whose own index is smaller than that of the prompt that started the running turn, or equal to it with the same parent row, is a rewind: its turn gets the next number, and every later turn moves by the same amount. A copied prompt and a prompt of somebody else in an agent's transcript start no turn. The store already keeps the own index and the parent row of each prompt, so no column is needed. Tried by rewriting the numbers in copies: each turn then held its own calls, and a second reading of a database with the wrong turns ended with the same tables as a first reading, so this mends stored history while the transcript exists.

**What was weighed.** Knowing a turn by its prompt is cleaner in the table and would let a copy and its original agree on a turn. Showing the whole conversation in a branch, with the copied calls marked, needs a second owner of a call, and every total then has to leave the marked calls out. Both need a migration, which [G0003](../backlog/G0003-no-backup-before-a-migration.md) holds back until a backup exists. That gap is the next work after this series.

**What stays open after both changes.** A branch of a branch whose copies name the session between can still depend on the order. The exact row at which a copy branched off is not stored, and can be told to the turn. A session known only from copies is incomplete, and no answer of a route says so yet. The reading problems of agent files that were copied into a branch's folder count for the branch. The first change logs each as a gap.

**Small calls made here.** A branch has no initial prompt and no turn 1 of its own, unless the user rewinds it to its first prompt ([D0140](../decisions/2026-12-26.md#d0140-what-a-copied-row-gives-in-the-cases-that-the-build-met)), and a page can show that of the original through the stored origin. The initial prompt of a session stays the earliest one, also when it was rewound. No page shows either yet. Both are the Quartermaster's reading and the Commander's to change.

## Changes

There are two changes. Neither needs a migration, and both raise `READER_VERSION`, because the same rows lead to other history.

| Change | What it does | Where | Needs |
| --- | --- | --- | --- |
| 1. `fix:` Copies of a transcript | Builds D0136: the owner by `forkedFrom`, what a copy gives, the shared condition for agents. A forwarded prompt is no message and no start. The reader knows the new names and `system/local_command`. Made-up transcripts of a session and its branch in the real shape, read in both orders and cut between any two rows, leave the same tables. A made-up branch of a branch is read in both shapes too: where its copies name the first original the tables are the same, and where they name the session between, which is the known limit, the tests write down what each order leaves. Closes G0010 and G0055, and logs the limits that stay as gaps | Topics `transcripts`, `ingestion` and `sessions`, their design documents | Nothing |
| 2. `fix:` Turns after a rewind | Builds D0137, after the one check on real transcripts that it names. Goes on counting when the index comes back, also when the reading goes on in the middle of a file. Closes G0005 and removes this study | Topics `ingestion` and `sessions`, their design documents | 1 |

Change 2 needs change 1, because the two number a copied prompt differently. Neither touches the web app or the routes: the figures that the pages show become right, and nothing new is shown.

## Questions

**1. What does a branched session show?** Settled by [D0136](../decisions/2026-12-26.md#d0136-a-branched-session-shows-only-its-own-calls-and-a-copied-row-belongs-to-the-session-it-was-copied-from): only the calls that were made in it.

**2. How are turns numbered after a rewind?** Settled by [D0137](../decisions/2026-12-26.md#d0137-after-a-rewind-the-history-goes-on-counting-the-turns): the history goes on counting.

**3. What happens to history that was saved before?** It is [Q0024](../questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md), R2 and P4: it is about the Commander's own saved history, and it comes up only once both changes are merged. A new reading mends the turns of a rewind, but not a session that a branch split: tried, a database that had read the branch first kept the calls with the branch.

## Risks and out of scope

### Risks

- **Only one of each was seen.** The rule for a rewind rests on the index being the depth in the chain, and only a rewind to the first prompt was seen. Not seen: a rewind to a later prompt or of the last turn only, one that also restores the code, one across a compaction, a branch of a branch, a branch from an earlier place or taken while an agent runs, and a resumed session. Whether every kind of copy carries `forkedFrom`, also from other versions of Claude Code, is not known. A copy without it behaves as today.
- **A second throwaway session would settle most of it:** three prompts, a rewind to the second, a rewind of the last one, a branch in which a prompt is sent before it is left, a branch of the branch, then leaving and resuming. The Commander is asked for it. The changes do not wait for it, and its findings go into the tests of whichever change is still open, or into the backlog.
- **A branch whose original was never read** creates the original from what the branch holds of it, without a title.
- **An agent's start that is stored too early stays,** because a start only ever moves to an earlier time. Question 3 covers it.

### Out of scope

- The exact row of the branch point, both ways of an origin (`branch` and `fork`) for one pair of sessions, and `parentAgentId` as a second way to the parent: each needs a migration or is not needed.
- Following the file `custom-title.json` of a session. The titles were right without it.
- The calls that Claude Code counts in its cost total and that no transcript holds, here 6 cents of 79. The [roadmap](../design/0017-roadmap.md) knows such requests.
- A page that shows a branch and its origin as one tree.
