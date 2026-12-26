---
id: "Q0039"
area: Product
question: "Do the background requests count in the cost at the top of the page of a session and in the list, or do they stand beside it?"
rank: R4
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T19:07:10Z
---

# Whether the background requests count in the cost of a session

## Context

Background requests are a line of their own ([D0029](../decisions/2026-12-24.md#d0029-background-requests-are-a-line-of-their-own)): the difference between Claude Code's own total and the calls that the transcript lists. That decision says that the sum on the page then matches Claude Code. Change 14 of [A session in depth](../study/S0004-a-session-in-depth.md) needs to know which figure is the cost of a session.

## Details

Claude Code writes its total when a session ends, so the difference is known only as of that moment, and not at all while a session first runs. The Quartermaster suggests option A. The question waits for the Commander until change 14 of the study is the next work that is left, and is then settled as the chain of command says, with a fresh Proofmaster attacking the suggestion.

## Options

- **A. No. The cost stays that of the listed calls,** as in the list and in the charts. Below it stand the background requests, and the sum of both as "By Claude Code's own count", with its moment. Every figure of the tool goes on meaning the same.
- **B. Yes.** The first figure matches Claude Code. It then jumps when a session ends, differs from the end of the chart, and is higher for ended sessions than for running ones.
