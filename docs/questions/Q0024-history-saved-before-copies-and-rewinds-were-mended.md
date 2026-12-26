---
id: "Q0024"
area: Database
question: "What happens to history that was saved before copies and rewinds were mended: is it started afresh once, moved by a rule, or left as it is?"
rank: R2
priority: P4
raisedBy: Forgemaster
createdAt: 2026-12-26T08:38:48Z
---

# History saved before copies and rewinds were mended

## Context

The server has saved the Commander's real sessions since they first started it. A session that was branched can be stored with calls, turns and a start that belong to the other session, as [Ingestion](../design/0011-ingestion.md#when-a-file-is-read-again) describes. The two changes, [D0136](../decisions/2026-12-26.md#d0136-a-branched-session-shows-only-its-own-calls-and-a-copied-row-belongs-to-the-session-it-was-copied-from) and [D0137](../decisions/2026-12-26.md#d0137-after-a-rewind-the-history-goes-on-counting-the-turns), mend what is read from then on. A new reading mends the turns of a rewind by itself, but not a session that a branch split, because a stored call stays with its first owner. The question comes up once both changes are merged.

## Details

It is the Commander's, because it is about their own saved history. No agent touches the real data folder: whatever is chosen, the Commander runs it, or the tool does it by code that a change adds.

The first change is built, and its Forgemaster tried a new reading on made-up history that the earlier version had stored, in both orders. The names that were not understood disappear, and the count of agents is right at once. A branch keeps its copied turns, its copied initial prompt, its early start and the type of its agents. Forwarded prompts stay as messages to their agents, which keep their early starts. Where the branch was read before its original, the copied calls, tool calls and messages also stay with the branch. Only a history that is begun afresh gets all of these right.

The change that counts the turns on after a rewind raised the version of the reader to 4, so every transcript that Claude Code still has is read again, and every turn of it then gets its own prompt and calls ([D0145](../decisions/2026-12-26.md#d0145-how-the-count-of-turns-after-a-rewind-is-built)). A new reading does not mend two things. In a branch that was rewound to before its own first prompt, an old turn stays without calls, and if that turn is the first, the wrong initial prompt stays too. Where the times of a file fall by whole turns, which was never seen, a wrong prompt can stay on a turn. A session whose transcript is gone is not read again at all.

The final review of both changes found one more thing that a new reading leaves. In a branch that a version of the reader before 3 had stored and that was rewound to a copied prompt before any prompt was sent in it, a turn whose number a copied prompt also had is mended only in part: it holds the calls of the branch itself, but it goes on naming the copied prompt when that one has the same own number as the prompt that starts the turn now, and when that is turn 1 the copied initial prompt stays. If the branch was read before its original, the copied calls stand in such a turn too. A history that is begun afresh gets this right too.

## Options

- **A. Start the history afresh once.** The Commander stops the server and moves the database file aside, with a command that the Quartermaster gives. The tool then reads every transcript that Claude Code still has, which it keeps for 30 days by default, and the history is days old. Lost from the pages is only a session whose transcript is gone already, and the file that was moved aside still holds it. No code.
- **B. A rule in the tool** that moves a stored row from a branch to the session it derives from. The store knows the origin already, so this needs no migration, but the turns and the start of the branch stay wrong without more code that removes them.
- **C. Leave it.** Only sessions that were branched before the fix stay wrong, and new ones are right.

The Quartermaster recommends A.
