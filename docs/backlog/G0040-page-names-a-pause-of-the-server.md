---
id: "G0040"
area: Architecture
summary: "The page says by itself that changes are found within 30 seconds, which is a value of the server, so a change of that value leaves a wrong sentence unnoticed."
priority: C4
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# The page names a pause of the server by itself

## Impact

Nothing is wrong today. If the server ever waits longer between two looks at the transcripts, the page promises more than is true. The sentence shows only when watching the folder fails on a system that can watch it, so few people see it.

## Details

The sentence is "The system does not tell of changes, so they are found within 30 seconds." in `packages/web/src/reading/wording.ts:35`. The comment on `notWatched` in `packages/contract/src/reading-state.ts:42` names the 30 seconds too. The value itself is `pauseBetweenSweepsInMilliseconds` in `packages/server/src/transcripts/following/transcript-follower.ts:21`. The code conventions have a value that both sides need reach the web app through the API.

The Assayer set the pause to 60 seconds, together with the tests of the server that name it. All unit and integration tests and the stories of these notices passed. [G0006](G0006-live-updates-wait-for-the-sweep.md) proposes to shorten the pause, which would leave the sentence true.

## Proposed fix

Leave the number out of the sentence, such as "so they are found a little later", and out of the comment. Change the story that quotes the sentence, `packages/web/src/reading/reading-notices.stories.tsx:104`, with it. A new field in the answer of the server would be more than this needs. This fits into one small change with [G0039](G0039-time-limits-that-depend-on-each-other.md). [B0003](B0003-missing-folder-of-transcripts-shows-as-two-problems.md) changes the notices beside this one.
