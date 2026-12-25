---
id: "G0021"
area: Checks
summary: "Two tests of the server wait on a connection that the server cuts and nobody hears its error in time, so they could fail on a system that reports the cut as an error."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-25T03:09:30Z
---

# Two tests in which nobody hears the error of a cut connection in time

## Impact

A test that waits on a connection which the server cuts can hear of the cut as an error, depending on the system and on which of two things arrives first. When nobody hears that error in time, Node.js ends the whole run for it, although every test passed. The check of the built server failed in this way on GitHub and never on a developer's computer. Two older tests have the same shape. Neither has been seen to fail.

## Details

The two places differ. In `packages/server/src/http-server/node-http-server.integration.test.ts`, the test "a stop cuts a request that does not finish in the time it is given" keeps the promise of `once(socket, "close")` and awaits the stop first. The socket has a listener for errors, but an error of the socket also rejects that kept promise, and nobody awaits it yet. In `hangingRequest` of `packages/server/src/run-server.integration.test.ts`, the socket has no listener for errors at all. The Forgemaster who fixed the check of the built server found them by reading, while looking for the same mistake elsewhere.

## Proposed fix

In the first place, await the close and the stop at once, or make the promise of the close one that an error cannot reject. In the second, listen for the error of the socket and decide whether a cut is what the test expects. Show the failure first with a made-up server that cuts before it answers, as the fix of the check of the built server did.
