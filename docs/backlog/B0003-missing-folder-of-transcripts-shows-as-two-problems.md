---
id: "B0003"
area: Product
summary: "While Claude Code has not made its folder for transcripts yet, the first screen reports two problems on macOS, of which one is untrue, and one problem elsewhere, and none of them names the folder."
priority: C4
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# A missing folder of transcripts shows as two problems

## Impact

Somebody who has never used Claude Code on the computer sees two problems on the first screen, or one where the system is not macOS, although all is well. They go away by themselves with the first session. Somebody who has moved the folder of Claude Code, which [G0016](G0016-claude-config-dir-is-not-read.md) is about, sees them too. They are then the only sign of what is wrong, and do not say it.

## Details

**To reproduce:** start the server with a home folder that has no folder `.claude/projects`, and open the page.

**What happens:** the page says "2 problems with following the transcripts." Unfolded, it lists two sentences, both with the code `ENOENT`:

- "The system does not tell of changes, so they are found within 30 seconds." On macOS this is untrue, because the system does tell of changes. Only the folder to watch is missing.
- "A folder cannot be listed, so nothing in it is read." It does not say which folder.

**What is expected:** no problem. [D0108](../decisions/2026-12-25.md#d0108-the-list-says-how-far-its-figures-can-be-trusted) has nothing show when all is well. With an empty `.claude/projects`, the page says only "No sessions yet".

The first problem comes from `transcript-follower.ts` in `packages/server/src/transcripts/following/`, and the second from `files/node-transcript-files.ts` below it. [Following transcripts](../design/0008-following-transcripts.md#problems) describes a missing `projects` as an `unreadableFolder`.

In the trial, the first session took 29.5 seconds to appear, and 1.3 seconds where the folder was there. This wait is not part of the defect, because the server watches nothing above that folder on purpose. All of this was tried on macOS only. That one problem shows elsewhere was read from the code and not tried: there the page leaves out a `notWatched` without a code.

## Proposed fix

Report one kind of its own while the folder is missing, in place of the two. Word it as a state and not as a problem, such as "There is no folder .claude/projects in your home folder yet. claude-lens goes on looking for it." This is true for a moved folder as well, and names no number, which [G0040](G0040-page-names-a-pause-of-the-server.md) is about. The words are fixed, so no path of the user is shown, as [D0099](../decisions/2026-12-25.md#d0099-the-server-tells-how-the-reading-goes-and-marks-a-session-whose-rows-are-known-to-be-missing) demands.

This changes `packages/contract/src/reading-state.ts`, its schema in the web app, the follower, `packages/web/src/reading/wording.ts`, [Following transcripts](../design/0008-following-transcripts.md) and [Live updates](../design/0015-live-updates.md#the-state-of-the-reading). It is best a change of its own.
