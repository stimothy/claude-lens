---
id: "G0049"
area: Checks
summary: "The stories of the web app wait with the default limit of their library, which is probably about one second, so a story can fail on a busy computer although the code is right."
priority: C3
foundBy: Assayer
createdAt: 2026-12-26T00:53:55Z
---

# The waits of the stories have no limit of their own

## Impact

Nothing fails today. A story that waits for something on a busy computer can run out of its wait and fail, although the code is right. A flaky test is a failure, so it would hold up whatever pull request meets it.

## Details

The stories under `packages/web/src` call `waitFor` 93 times, and none passes a limit. No limit is set in `.storybook/` or in `vitest.component.config.mjs` either. The default of the library is probably about one second. Nobody has looked it up or tried it.

The integration tests of the server had the same kind of wait in one place, and their own helper calls one second too short for a busy machine. That place now waits with the helper. Whether a story is as much at risk is not known: a story waits for the page to draw, not for a server.

## Proposed fix

Find out what the default is, and whether a story can reach it under load, by running the component tests while the machine is busy. If it can, set one limit for all waits of the stories where the component tests are configured, and do not add a limit to each call.
