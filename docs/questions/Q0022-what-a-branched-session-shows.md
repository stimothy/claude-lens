---
id: "Q0022"
area: Database
question: "Does a branched session show only the calls made in it, or the whole conversation with the copied calls marked?"
rank: R3
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-26T08:38:48Z
---

# What a branched session shows

## Context

Claude Code copies the rows of a conversation into the transcript of a branched session, as the [study](../study/S0003-copies-and-rewinds-in-the-history.md#current-state) describes. Today the order in which the files are read decides which of the two sessions gets a copied call, so the cost of each can be wrong. The first change of the study needs the answer.

## Details

The Quartermaster suggests a decision and a fresh Proofmaster attacks it, once no decided work is left. The Commander may answer first at any time. The answer amends [D0064](../decisions/2026-12-24.md), which keeps a copied fact with its first owner.

## Options

- **A. Its own calls only.** A copied row belongs to the session it was copied from. Each call is counted once, in the session that paid for it, in whatever order the files are read. The origin of the branch is kept, so a page can link to it. A branch whose original was never read creates the original from what it holds of it.
- **B. The whole conversation, with the copied calls marked.** A branch then shows what the user sees in Claude Code. A call has one owner in the tables, so this needs a migration, which gap G0003 holds back, and every total has to leave the marked calls out.

The Forgemaster that read the real transcripts recommends A, and so does the Quartermaster.
