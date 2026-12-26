---
id: "B0012"
area: Product
summary: "A session whose ID is `.` or `..` has no page of its own: its address would open the list or the start page, so the list and the page of a branch name it without a link."
priority: C4
foundBy: Proofmaster
createdAt: 2026-12-26T21:17:20Z
---

# A session whose ID is a dot or two has no page of its own

## Impact

Only a transcript that was made by hand is affected, because Claude Code gives a session a long ID of letters and digits. Such a session stands in the list, but its page cannot be reached: the list and the line "Branched from" show its name without a link, because the link would open another page of the app.

## Details

The address of the page of a session is `/sessions/` followed by the ID, with every slash encoded. An ID of `..` gives `/sessions/..`, which the browser and the router resolve to the start page, and an ID of `.` gives the list of sessions. Encoding the dots does not help, because a browser reads `%2E` as a dot before it resolves the address.

The change in which a branch names its original took the wrong links away: `hasOwnAddress` in `packages/web/src/sessions/places.ts` tells whether a session has an address of its own, and the list and the line "Branched from" show the name as plain text where it has none. What is left is that the page of such a session cannot be opened. The check of a short name, `isShortName` in `packages/server/src/disclosure/short-name.ts`, allows dots, and the ID of a session itself goes through no such check.

## Proposed fix

Give such a session an address that the router does not resolve away, for example with a mark before the ID that no real ID has, and let `hasOwnAddress` go. Do not narrow `isShortName`, which many other names pass through. Nothing forces a later third user of `addressOfSession` to ask `hasOwnAddress` first, which the same mend would end.
