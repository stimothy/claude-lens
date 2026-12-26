---
id: "G0059"
area: Database
summary: "When the copies in a branch of a branch name the session between and not the first original, the order in which the files are read decides which of the two gets the copied calls and a start."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-26T10:08:57Z
---

# A branch of a branch can give calls to the session between

## Impact

A session that was branched twice in a row can show calls and a cost that belong to its original, or miss them, depending on whether the server ran when the second branch was made. The sums over all sessions stay right.

## Details

A copied row belongs to the session that its `forkedFrom` names. Whether Claude Code names the first original or the session between in a branch of a branch is not known: no real one was read. Where it names the first original, every order of reading leaves the same tables. Where it names the session between, the tests write down what each of the six orders leaves: the copied calls go to the session between only when the second branch is read before the original, and the session between gets the start of a copied row whenever the second branch is read before it. [Session store](../design/0009-session-store.md#copies-of-a-transcript) names the limit.

## Proposed fix

Read a real branch of a branch first, which needs a throwaway session of the Commander. If its copies name the session between, follow the chain of origins to the first one when a copy is saved, which the stored origin of a session allows without a migration.
