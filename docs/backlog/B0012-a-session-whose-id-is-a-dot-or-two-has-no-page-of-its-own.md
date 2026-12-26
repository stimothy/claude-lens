---
id: "B0012"
area: Product
summary: "A session whose ID is `.` or `..` has no page of its own: its link in the list, and as the original of a branch, opens the list or the start page."
priority: C4
foundBy: Proofmaster
createdAt: 2026-12-26T21:17:20Z
---

# A session whose ID is a dot or two has no page of its own

## Impact

Only a transcript that was made by hand is affected, because Claude Code gives a session a long ID of letters and digits. Such a session stands in the list, but its link opens another page of the app, so its page cannot be reached. Nothing leads outside the app.

## Details

The address of the page of a session is `/sessions/` followed by the ID, with every slash encoded. An ID of `..` gives `/sessions/..`, which the browser and the router resolve to the start page, and an ID of `.` gives the list of sessions. Encoding the dots does not help, because `%2E%2E` resolves the same way. `addressOfSession` in `packages/web/src/sessions/places.ts` builds the address.

It was so for the links of the list before. The line "Branched from" on the page of a branch is a second place: a made-up transcript with a copied row and an origin that both name `..` gives a link to it. The check of a short name, `isShortName` in `packages/server/src/disclosure/short-name.ts`, allows dots, and the ID of a session itself goes through no such check.

## Proposed fix

The smallest step is a sentence in the design document of the session pages, beside the limit that it names for a slash, so that the limit is known. A real mend would give such a session an address that the router does not resolve away, or show its ID without a link. Do not narrow `isShortName`, which many other names pass through.
