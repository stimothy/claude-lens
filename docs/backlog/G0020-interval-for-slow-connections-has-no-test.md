---
id: "G0020"
area: Checks
summary: "No test holds how often the server looks for connections that are too slow, so a wrong interval there would pass every check."
priority: C4
foundBy: Raider
createdAt: 2026-12-25T02:53:19Z
---

# The interval for slow connections has no test

## Impact

The server cuts off a sender that does not finish its request in time. It looks for such connections once a second. No test holds that number: the tests that show the cutting off set their own, shorter interval. A change that made the interval very long would pass every check, and a slow sender would then keep its connection far longer than the limits say.

## Details

The review of the change that fixed two flaky tests found it. The number stands in `packages/server/src/http-server/node-http-server.ts`. [HTTP server](../design/0012-http-server.md#limits-and-errors) describes the limits.

## Proposed fix

Hold the interval with the other limits in the test that compares what the server sets with what the design says.
