---
id: "G0002"
area: Checks
summary: "The CodeRabbit process asks an agent to read, answer and resolve review threads, but no document gives a command for it, and `gh pr view --comments` leaves out the inline comments."
priority: C4
foundBy: Recruit
createdAt: 2026-12-24T06:38:19Z
---

# No commands for review threads

## Impact

An agent that follows the CodeRabbit process for the first time has to find out by itself how to list the review threads of a pull request, how to reply to one and how to resolve one. The obvious command, `gh pr view <n> --comments`, does not show the inline comments of a review, so a thread can be missed. Agents that already know GitHub's API are not held up.

## Details

Neither the project's instructions nor the design doc on waiting for pull requests names a command for listing, answering or resolving review threads. The GitHub CLI has none of its own for threads, so they are reached through its `api` command, and whether a thread is resolved is only in the GraphQL API. What is wanted is a short passage that gives the commands.

## Proposed fix

Add the passage to the design doc on waiting for pull requests, and leave the Commander's wording of the process alone.
