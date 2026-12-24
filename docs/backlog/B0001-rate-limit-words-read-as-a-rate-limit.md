---
id: "B0001"
area: Checks
summary: "The `coderabbit` mode of `scripts/wait-for-pr.sh` prints `rate-limited` for any comment by CodeRabbit that contains the words \"rate limit\", also when the comment is a review of a change about rate limits."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-24T05:41:56Z
---

# Rate-limit words read as a rate limit

## Impact

An agent that follows the CodeRabbit process would treat such a pull request as rate-limited and stop waiting for a review that is in fact coming. The merge gate still holds the pull request back while CodeRabbit's threads are open, so the harm is a confusing wait and not a wrong merge.

## Details

The mode tests the body of every comment and review by CodeRabbit for "rate limit" or "review limit reached", without regard to case. A walkthrough or a review that only mentions rate limits therefore matches. The expected result for such a comment is `reviewing`. This is not a rare case: the mode printed `rate-limited` for the third pull request of this repository, which CodeRabbit did review, because its review discussed this very behavior. The script came from the Commander's other projects with this behavior, as D0006 records.

## Proposed fix

Match the wording of CodeRabbit's own rate-limit notice more closely, such as its heading, in the same way as the notice about drafts is recognized. A real notice is now on record: on the fourth pull request of this repository CodeRabbit posted a comment that opens with a warning mark and the heading `Review limit reached`. Matching that heading, as the notice about drafts is matched by its heading, would no longer catch a review that only mentions rate limits.
