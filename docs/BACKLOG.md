# Backlog

This file is the log of open defects and gaps, for humans and AI agents alike.
A defect (`B`) is something that does not work as intended. A gap (`G`) is something missing that is needed.
Each item's details live in its own file in [backlog/](backlog/).
Only open items are listed here. When an item is fixed, or will not be fixed, its row and file are removed.
The ID cell of each row links to that item's file.
This log can be read by anyone who can read the project, so an undisclosed security vulnerability never goes here: it is reported to the Commander privately.
How the backlog is written and indexed is defined in [.claude/rules/documentation.md](../.claude/rules/documentation.md).

## Priorities

An item's priority reflects how important it is and how much it affects the project or its users, and the priorities are explained in [the backlog priorities](../.claude/war-table/README.md#backlog-priorities).

## Defects

| ID | Area | Defect | Priority | Found By | Created At |
| --- | --- | --- | --- | --- | --- |
| [B0001](backlog/B0001-rate-limit-words-read-as-a-rate-limit.md) | Checks | The `coderabbit` mode of `scripts/wait-for-pr.sh` prints `rate-limited` for any comment by CodeRabbit that contains the words "rate limit", also when the comment is a review of a change about rate limits. | C4 | Forgemaster | 2026-12-24T05:41:56Z |

## Gaps

| ID | Area | Gap | Priority | Found By | Created At |
| --- | --- | --- | --- | --- | --- |
| [G0001](backlog/G0001-emoji-answer-of-coderabbit-not-verified.md) | Checks | Nothing has verified that the `answered` mode of `scripts/wait-for-pr.sh` sees an emoji answer by CodeRabbit. GitHub may report no user for a reaction that a bot left. | C3 | Forgemaster | 2026-12-24T05:41:56Z |
