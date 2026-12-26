---
id: "0022"
title: Turns of a conversation
description: "How the ingestion finds the turns of a conversation and numbers them, in a main conversation with its rewinds and in an agent, and where a number can be wrong."
createdAt: 2026-12-26T11:45:28Z
updatedAt: 2026-12-26T13:21:12Z
---

# Turns of a conversation

A turn begins with a prompt and holds all that follows it, up to the prompt of the next one. This document says how the topic `ingestion` finds the turns while it reads a transcript from top to bottom, and which number each gets. It was split from [Ingestion](0011-ingestion.md), which tells how a transcript is read. [Session store](0009-session-store.md#turns) says how the history keeps a turn and what its number means. The rules stand in [turns.ts](../../packages/server/src/ingestion/sections/turns.ts).

## In a main conversation

In the transcript of a main conversation every prompt carries Claude Code's own number of its turn, except for a prompt that belongs to the running one. As long as there was no rewind, the turn gets this number. [After a rewind](0007-transcripts.md#a-rewind) Claude Code gives a number again that it has given before, and the turns are counted on. Each prompt with a number is compared with the prompt that started the running turn, as the following diagram shows.

```mermaid
flowchart TD
    prompt["Claude Code has numbered a prompt of the session of the file"] --> running{"Does a turn of this conversation run?"}
    running -->|no| own["The ingestion starts a turn with Claude Code's own number"]
    running -->|yes| again{"Did the same row start the running turn?"}
    again -->|yes| keep["The ingestion goes on with the running turn"]
    again -->|no| compare{"How does its own number compare with that of the prompt that started the turn?"}
    compare -->|greater| moved["The ingestion starts a turn with the own number, moved by as much as the running turn"]
    compare -->|smaller| rewind["The ingestion takes it for a rewind and starts a turn with the next number"]
    compare -->|the same| row{"Do both prompts follow the same row, or both none?"}
    row -->|yes| rewind
    row -->|no| none["The ingestion leaves the prompt in the running turn"]
```

After turns 1, 2 and 3, a rewind to the second prompt gives the prompt the own number 2 and the turn the number 4. The turn has moved by two, and so has every later one: the next prompt has the own number 3 and starts turn 5. [By how much the turns have moved](0009-session-store.md#turns) follows from what the history keeps, so the next section can go on from it.

- **What a rewind is compared with** is only the prompt that started the running turn, and not any earlier one. A second rewind to the same prompt is therefore one more turn, and so is a rewind of a turn that made no call.
- **A row that stands twice** in the file is no rewind of itself, although it has the same number and follows the same row. When the prompt that started the running turn comes again, also after a stop, the turn goes on. Only this one prompt is known, so when the rows of several turns stand twice as a block, they are taken for a rewind: the turns are counted again, and the calls go over to the new ones. No such row was seen.
- **Two prompts with the same number that follow different rows** share a turn. One such pair was seen among 1,349 numbered prompts in real transcripts. The second prompt arrived 2 milliseconds after the first, and no call was answered between them. The first one in the file starts the turn, and what follows is never compared with the second. When the user rewinds to such a second prompt while their turn is running, the rewind is missed: the new prompt has the same number and does not follow the row that the first one follows.
- **A rewind of the last turn that a command follows** is missed. When the user rewinds the last turn and runs a command that Claude Code writes into the transcript, such as `/model`, before sending the new prompt, that prompt follows the output of the command and not the row that the rewound prompt follows. It therefore starts no turn, its calls count towards the rewound turn, and every later turn has a number that is one too low until [the count begins again](#where-the-count-begins-again). The calls and the cost of the session stay right. No such rewind was seen: this is inferred from how a command is written elsewhere. The defect [B0004](../backlog/B0004-a-rewind-that-a-command-follows-is-missed.md) holds the case.
- **Only a rewind to the first prompt was seen** in a real transcript. The other kinds rest on the number being the depth in the conversation. A rewind that the rule misses leaves two turns in one, as before, and one that it sees wrongly adds a turn.

## In an agent

In the transcript of an agent there are no numbers, so the turns are counted. A rewind of the main conversation changes nothing about them. The first prompt of the agent starts turn 1, whoever sent it. Each later prompt starts the next turn when its origin is `coordinator`, which is what Claude Code calls the parent. A prompt with any other origin, such as one that the user sent to the agent, belongs to the running turn. So does the summary after a compaction.

## Rows of somebody else

Two kinds of rows of somebody else were seen in a transcript. Copied rows [have no part in the turns](0021-copies-of-a-transcript.md#what-a-copied-row-gives). The rows in the files of agents that were [copied into the folder of a branch](0021-copies-of-a-transcript.md) name the original without saying that they are copies. For these and for any other row of somebody else, these rules hold:

- **A prompt of somebody else in the transcript of an agent** starts no turn, neither one of the agent nor one of its own conversation, also when it carries a number.
- **A prompt of another session in the transcript of a main conversation,** if it carries a number, starts the turn of this number in that session.
- **A prompt of an agent in the transcript of a main conversation** starts no turn, because nobody can say which one it would be.
- **A prompt with a number whose agent is in doubt** ends the running turn in the transcript of a main conversation. The turn itself is not saved, and what follows has no turn until the next number, instead of a wrong one.

## Where the count begins again

What the count goes on from is the prompt that started the running turn. After a turn of another session or of an agent in doubt, the next prompt of the conversation finds no turn of its own running, so it gets Claude Code's own number again. The same happens at the start of each file.

As long as there was no rewind before, this number is the right one. After a rewind, however, it can be the number of an older turn. **Two turns then share a number, and their calls stand together.** Which of the two prompts the turn names depends on where the reading stopped, on whether the file was read before and on which file was read first. A reading that stops in such a turn goes on from the prompt that the turn names, which can be the wrong one. The later turns can then get other numbers and other calls, and a rewind can be missed or seen wrongly.

There are three such cases:

- **A numbered prompt of another session, or of an agent in doubt, stands after a rewind** in the transcript of a main conversation. After the prompts with the own numbers 1, 2 and 1, which start the turns 1, 2 and 3, such a prompt comes, and then two more with the own numbers 2 and 3. These two start the turns 2 and 3 again.
- **One conversation stands in two files, and one of them holds a rewind.** The other file goes on with Claude Code's own numbers, which the turns of the first one have passed.
- **Rows of a rewound conversation stand in the file of another session without saying that they are copies.** They bring Claude Code's own numbers with them. Read last, they move the calls of the later turns back into the first ones.

None of these was seen in a real transcript. Mending them would take more than the history knows of a file.

## A prompt that cannot be read

A prompt that cannot be read starts no turn, and what follows it counts towards the turn before it. The numbers of later turns can be wrong too.

**In a main conversation** the numbers hold as long as there is no rewind, because every prompt brings its own. Two prompts are needed to count on after one:

- When the prompt of the rewind itself cannot be read, the next prompt with a smaller number than that of the running turn is taken for the rewind. When the next prompt has the same number, it stays in the turn that was running before the rewind, and with a greater one it starts the turn after it. The rewind is then missed.
- When the last prompt before the rewind cannot be read, the rewind is compared with an earlier one. It is still seen, or taken for an ordinary next turn.

In each of these cases every later turn has a number that is too low.

**In an agent** every turn is counted from the one before it:

- When the prompt came from the parent and was not the first of the agent, every later turn has a number that is one too low.
- When it was the first of the agent, the next prompt starts turn 1, whoever sent it, and what stands before that one has no turn. If the next prompt came from the parent, its turn and every later one have a number that is one too low.
- Any other prompt would have started no turn, so nothing changes.

A reader that understands the row corrects all this when the [file is read again](0011-ingestion.md#when-a-file-is-read-again).

**A number above 1,000,000** counts as one that cannot be read, and so does its prompt, which shows [among what was not understood](0011-ingestion.md#what-was-not-understood). No conversation has so many turns, but a transcript is a file that anything can write. The database keeps whole numbers up to 2^63, and Node.js reads them back only below 2^53. Without the limit, one absurd number and a rewind after it would give a turn a number that is lost on the way back. A progress that names this turn [counts as none](0011-ingestion.md#a-pause-of-the-run), so the file would be read from its start again and store the same number again. In a file that takes more than one step, the reading of every session could then pause there at each try. With it, a prompt adds at most a million to the number of the turn before it, so no file that a disk can hold gets near.

## How it is tested

A unit test holds a table of cases for the rules. The integration tests in `sections/rewinds/` read [whole transcripts with every kind of rewind](0011-ingestion.md#how-it-is-tested) into a real database, with a stop at every place. An integration test of the service holds that an absurd number stops neither its own file nor another one.
