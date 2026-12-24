---
id: "G0001"
area: Checks
summary: "Nothing has verified that the `answered` mode of `scripts/wait-for-pr.sh` sees an emoji answer by CodeRabbit. GitHub may report no user for a reaction that a bot left."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-24T05:41:56Z
---

# Emoji answer of CodeRabbit not verified

## Impact

If the mode cannot see CodeRabbit's reaction, a thread that CodeRabbit answers only with an emoji counts as unanswered. The wait then runs until CodeRabbit resolves the thread or replies in words, or until the timeout of one hour. Nothing merges wrongly, but an agent can lose up to an hour for each such wait.

## Details

The mode reads the reactions on the last comment of a thread and compares the login of each reaction's user with CodeRabbit's. GitHub's GraphQL schema gives that field the type `User`, while CodeRabbit is a `Bot`, so the field may be empty for its reactions. The first pull request has no reaction to check this on, and the tests use made-up answers. What is wanted is one check against a real reaction by CodeRabbit, and a fix if the field is empty.

## Proposed fix

Check the mode at the first real emoji answer. If the user is empty, read the `reactionGroups` of the comment instead, whose `reactors` can hold a `Bot`, and add a test for it.
