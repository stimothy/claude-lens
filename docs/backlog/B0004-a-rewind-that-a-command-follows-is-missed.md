---
id: "B0004"
area: Database
summary: "A rewind of the last turn is missed when a command such as `/model` stands between the rewind and the new prompt, so the calls of two turns stand in one and every later turn has a number that is one too low."
priority: C3
foundBy: Raider
createdAt: 2026-12-26T13:17:58Z
---

# A rewind that a command follows is missed

## Impact

No page and no route shows a turn yet, and the calls and the cost of the session stay right. Once turns are shown, two turns would appear as one, and every later turn of that conversation would carry a number that is one too low.

## Details

[Turns of a conversation](../design/0022-turns-of-a-conversation.md#in-a-main-conversation) counts a prompt with the number of the running turn as a rewind only when it follows the same row as the prompt that started that turn. When the user rewinds the last turn and then runs a command that Claude Code writes into the transcript, such as `/model`, the new prompt follows the output of the command. It has the same number and another followed row, so it starts no turn.

The final review of the series showed it with made-up rows: the prompts a with number 1 and b with number 2, two rows of a command, then b2 with number 2 and d with number 3. Turn 2 names b and holds the calls of b and of b2, and d becomes turn 3. Without the rows of the command, the turns are 1 to 4, each with its own call.

Nobody has seen Claude Code write these rows after a rewind. The shape is inferred from how a command is written elsewhere.

## Proposed fix

First get a real transcript: in a throwaway session, rewind the last turn, run `/model` and send a prompt. If the rows are as inferred, the smallest candidate for the rule also counts a prompt with the same number and another followed row as a rewind when a call was answered in the running turn. It needs no column and no migration, but a wider query for the progress, more state in the reading and a higher `READER_VERSION`. It still misses a rewound turn without a call. Any change of the rule amends the decision on counting the turns, so it needs a decision of its own.
