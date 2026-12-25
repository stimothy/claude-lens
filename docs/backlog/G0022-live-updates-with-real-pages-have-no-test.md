---
id: "G0022"
area: Checks
summary: "No committed test runs the live updates with a real stream of the server and several real pages, so a mistake in how they meet shows only in a browser."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-25T04:39:03Z
---

# The live updates with real pages have no test

## Impact

The pages of a browser share one stream of the server's events. The rules of that sharing are tested with a made-up browser, and stories run them with the real lock and channel of one page and a made-up stream. No committed test opens the real stream against a running server, closes or freezes a real leader, or runs the start-up code that connects the parts. A mistake there, such as a page that gets no events or two pages that both lead, passes every check and leaves a person with old figures and no notice.

## Details

The Forgemaster of the list tried these once by hand, with eight pages in the headless browser of the project and the built server: the pages shared one stream, a new session showed on all of them, and another page led after the leader was closed, crashed or hung. The fixes that the review asked for afterwards, for a page opened just after a new start and for a leader that was replaced, are held by tests with made-up parts only. [Live updates](../design/0015-live-updates.md#how-it-is-tested) lists what is not tested. Gap [G0007](G0007-start-up-code-of-the-web-app-has-no-test.md) holds the start-up code alone.

## Proposed fix

The change that adds the test of the whole flow opens several pages of the built app against a server that it started, and expects that a new session shows on all of them, that one stream is open, and that the pages go on after the leader is closed and after the server is started again.
