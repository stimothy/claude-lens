---
id: "G0007"
area: Checks
summary: "No test runs the start-up code of the web app in `main.tsx`, so a wrong router or a wrong adapter there shows only when a person opens the built app."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-24T13:20:25Z
---

# The start-up code of the web app has no test

## Impact

The stories test the app from its routes down. The file `main.tsx`, which picks the router and the adapter that keeps the choice of theme and starts the app, runs in no test. Since the list of sessions it also makes the adapter that asks the server, and connects the moments at which a page is seen again. Since the live updates it joins the pages of the browser and connects their news with the requests. A mistake there, such as a router with paths behind a `#` or a page that never asks again when it is seen, passes every check and shows only in the built app.

## Details

The Forgemaster of the change that built the frame tried this mistake, and no test caught it. Only a test that opens the built app can run the file. [Web app](../design/0010-web-app.md) says so.

## Proposed fix

The change that adds the test of the whole flow opens the built app in a browser. Have that test also expect a real path after a link is followed, the stored choice of theme to hold after a reload, and the list to show a session of the server that it started.
