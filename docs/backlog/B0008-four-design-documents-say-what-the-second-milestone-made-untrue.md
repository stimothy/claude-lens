---
id: "B0008"
area: Documentation
summary: "Four design documents say things that the second milestone made untrue, among them a rule that every page shows beside a figure which calls lack a price, which the list no longer does."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-26T18:48:01Z
---

# Four design documents say what the second milestone made untrue

## Impact

Whoever builds the next page with figures by the rule of the session API builds against what the list does and what the document on the session pages says. The other three sentences mislead less.

## Details

- **[Session API](../design/0013-session-api.md), "What a page has to keep to".** It demands that every page shows the calls without a price beside a BITE or a cost, and names the web searches beside a cost. Since the list was drawn in the picked look, it shows only the sign "≥", and [Session pages](../design/0016-session-pages.md) says that the reasons stand only on the page of the session.
- **[Web app](../design/0010-web-app.md), on the colors of the lines.** It says that no page uses `series-3` to `series-5`. The sample on the page for the settings draws all five.
- **[Stories and component tests](../design/0018-stories-and-component-tests.md).** It says that two stories use the real `localStorage`. There are three.
- **Web app, on the order of the Tab key.** It leaves out the links "Sessions" and "Settings", which stand between the name and the menu.
- **[HTTP server](../design/0012-http-server.md).** It gives the web app in memory as about 860 KB. The build is 1,133 KB, of which the font is 230.

## Proposed fix

In the session API, say that a page marks such a figure as a least one, with "≥" or "at least", and that the reasons stand on the page of the session. Say that only the sample shows the three colors and no chart yet, leave the number of stories out, add the two links to the order, and say "a little over 1 MB".
