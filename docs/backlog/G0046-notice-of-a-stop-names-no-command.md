---
id: "G0046"
area: Product
summary: "The page of a server that has stopped says to start it again, but not with which command."
priority: C4
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The notice of a stopped server names no command

## Impact

Whoever stops claude-lens in the browser, or finds it stopped, may not remember how it was started. The page asks for a start and leaves the user to look the command up.

## Details

Two texts in `packages/web/src/connection/wording.ts` ask for a start:

- `stopped`: "claude-lens has stopped. Start it again to go on."
- `lost`: "This page gets no updates at the moment, so what it shows can be out of date. If claude-lens was stopped, start it again. This page then goes on by itself."

The words of these notices are the Commander's to change, as [Q0012](../questions/Q0012-look-of-the-list-of-sessions.md) says. It does not raise this point.

## Proposed fix

Name the command in both: "Start it again with claude-lens start --detached to go on." and "If claude-lens was stopped, start it again with claude-lens start --detached." The stories that quote the sentences, in `packages/web/src/app.stories.tsx` and `packages/web/src/connection/connection-notice.stories.tsx`, change with them. This can go into one change with the lines that [G0035](G0035-bite-is-explained-nowhere-a-user-looks.md) and [G0036](G0036-cost-does-not-say-what-it-is.md) add to the web app.
