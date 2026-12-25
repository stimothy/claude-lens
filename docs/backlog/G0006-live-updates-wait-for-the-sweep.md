---
id: "G0006"
area: Product
summary: "On Linux and Windows the server notices new lines of a session only with its sweep, up to 30 seconds late, because it watches the folder of the transcripts only on macOS."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-24T12:36:44Z
---

# Live updates wait for the sweep on Linux and Windows

## Impact

On macOS a new line of a running session reaches the server within a fraction of a second. On Linux and Windows it arrives with the next sweep, up to 30 seconds later, so a chart of a running session lags by that much. Nothing is lost, and sessions that have ended are not affected.

## Details

D0059 has the follower watch the folder of the transcripts only on macOS, where Node.js covers a whole tree with one watch. On Linux, Node.js walks the tree and takes one watcher for every folder and file, and the system's limit of watchers can be reached with a few thousand transcripts. Watching on Linux was not tried, and nothing was tried on Windows. The sweep on Linux runs in CI, in the integration tests and in the tests of the whole flow, with made-up files. [Following transcripts](../design/0008-following-transcripts.md#events-and-sweeps) describes the events and the sweep.

## Proposed fix

Try both systems first. Then either watch only the folders of the sessions that changed lately, which needs few watchers, or shorten the sweep for files that changed in the last minutes.
