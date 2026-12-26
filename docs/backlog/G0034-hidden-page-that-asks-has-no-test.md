---
id: "G0034"
area: Checks
summary: "No test fails when the start-up code of the web app no longer looks at whether anybody sees the page, so every tab in the background could ask the server at every event and all checks would still pass."
priority: C3
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# No test holds that a hidden page asks for nothing

## Impact

Nothing is wrong today. If a later change loses the connection, every tab in the background asks for its list or its session at every event. For a very long session, [G0028](G0028-a-watched-session-is-gone-through-at-every-event.md) says how much work each of these requests is. Nobody would notice, because the page looks the same and every check stays green.

## Details

[Live updates](../design/0015-live-updates.md#what-a-page-asks-for) says that a page that nobody sees asks for nothing. The parts of this rule have unit tests. That the app connects them to the real document stands only in `packages/web/src/main.tsx`, which no unit test, integration test or story runs. The tests of the whole flow do run it, but no page is ever hidden in them.

Two mistakes were tried, each alone. The type check, the linter, the build, `test:build`, `npm test` and `test:end-to-end` passed with both.

- **Line 35,** `mayAskByItself({ hidden: false }, live)` in place of `mayAskByItself(document, live)`: a hidden page asks at every event.
- **Line 33,** `isVisible: (): boolean => true`: a hidden page says hello to the leader, which the design document rules out. This is the lesser one, because such a page takes the lead only from a leader that does not answer within 2 seconds.

As a control, `mayAskByItself({ hidden: true }, live)` failed both tests of the whole flow.

## Proposed fix

Extend the step "a page that is seen again asks again" in `end-to-end/pages-of-a-browser.end-to-end.test.ts`. Have the leader report `document.hidden` as true, let the session change, and wait until another page shows the change. Expect no request from the leader until then. Then have it report false again, and expect a request. It has to be the leader, because it passes news on and decides about itself in the same turn, so the test needs no pause. A trial of this step passed with the right code and failed with the mistake in line 35.

No test for line 33 was tried. If no simple one is found, name it in the list of what is not tested in [Live updates](../design/0015-live-updates.md#how-it-is-tested).
