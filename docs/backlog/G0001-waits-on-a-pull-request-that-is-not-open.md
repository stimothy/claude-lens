---
id: "G0001"
area: Checks
summary: "The `ready` and `approved` modes of `scripts/wait-for-pr.sh` do not notice that a pull request is merged or closed. They wait out their whole timeout and print `timeout`."
priority: C4
foundBy: Recruit
createdAt: 2026-12-24T06:38:19Z
---

# Waits on a pull request that is not open

## Impact

An agent that starts one of these waits on a pull request that has just been merged or closed loses up to an hour, which is the default timeout, before it learns that nothing will change. The script never reports a false success, so nothing merges wrongly.

## Details

The script never asks GitHub for the state of the pull request. For a merged pull request GitHub reports no clean merge state, so the `ready` mode keeps waiting. The `approved` mode does the same on a closed pull request that CodeRabbit never approved. A first-time user met this when trying the script on the merged and closed pull requests of this repository. What is wanted is that the script stops at once, with a clear message, when the pull request is not open and the awaited condition is not met.

## Proposed fix

Read the state of the pull request with the other fields, and end the wait with an error when it is merged or closed. A test with a merged and a closed pull request leads the change.
