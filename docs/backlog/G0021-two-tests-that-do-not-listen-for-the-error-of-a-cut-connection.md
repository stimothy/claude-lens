---
id: "G0021"
area: Checks
summary: "Two tests of the server wait on a connection that the server cuts and do not listen for its error, so they could fail on a system that reports the cut as an error."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-25T03:09:30Z
---

# Two tests that do not listen for the error of a cut connection

## Impact

A test that waits on a connection which the server cuts can hear of the cut as an error, depending on the system and on which of two things arrives first. When nobody listens for that error, Node.js ends the whole run for it, although every test passed. The check of the built server failed in this way on GitHub and never on a developer's computer. Two older tests have the same shape. Neither has been seen to fail.

## Details

The two places are the wait for the `close` of a socket in `packages/server/src/http-server/node-http-server.integration.test.ts`, and the socket without a listener for errors in `hangingRequest` of `packages/server/src/run-server.integration.test.ts`. The Forgemaster who fixed the check of the built server found them by reading, while looking for the same mistake elsewhere.

## Proposed fix

Listen for the error of the connection in both places, and decide for each whether a cut is what the test expects. Show the failure first with a made-up server that cuts before it answers, as the fix of the check of the built server did.
