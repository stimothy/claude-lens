---
id: "G0061"
area: Database
summary: "A reading problem in an agent file that was copied into the folder of a branch counts for the branch, an unknown row among the copies of its main transcript counts for both sessions, and the row of the branch point stays with the branch."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T10:08:57Z
---

# Problems in the copies of a branch count for the branch

## Impact

A branch can be marked as not fully understood for a row that its original holds, and the count of problems of a session can name rows that are another session's.

## Details

Claude Code copies the files of the agents byte for byte into the folder of a branched session. Their rows carry no `forkedFrom`, so what the reader does not understand in them is counted for the branch whose folder holds the file. An unknown row among the copies in the main transcript of a branch says where it was copied from and is counted for both. The row at which the branch was made stays with the branch. [Session store](../design/0009-session-store.md#copies-of-a-transcript) names the three.

## Proposed fix

Count a problem of a copied row for the session that the row belongs to, and tell a copied agent file by the session that its rows name.
