---
id: "G0032"
area: Tooling
summary: "The design document of the web app has more than 300 lines, the length at which the documentation rules ask for a split."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-25T15:46:20Z
---

# Design document of the web app is past its length

## Impact

A design document that is too long is read in part, and an agent that reads only part of it before changing the web app misses a rule.

## Details

[Web app](../design/0010-web-app.md) passed 300 lines with the charts. Its list of sessions already moved into a document of its own, [Session pages](../design/0016-session-pages.md).

## Proposed fix

Move the stories and component tests, or the theme, into a design document of their own, word for word, and change the links to the sections that moved, in a pull request that changes nothing else.
