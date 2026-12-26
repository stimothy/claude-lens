---
id: "G0068"
area: Checks
summary: "No test fails when the link \"Sessions\" of the header leads to another page, when the two panels of the page for the settings no longer stand side by side, or when the list loses its form for windows of middle width."
priority: C4
foundBy: Assayer
createdAt: 2026-12-26T18:48:01Z
---

# A link of the header and two forms of pages have no test

## Impact

A change can break the way back to the list, or one of two forms that the documents promise, and every check passes.

## Details

- **The link "Sessions"** in `packages/web/src/frame/header.tsx`. Pointed at `/figures`, all 122 component tests passed, and no test of the whole flow uses the link.
- **The look and the history side by side** from 56rem, in `settings-page.module.css`.
- **The figures that follow their names** between 36rem and 60rem in the list, in `table-of-sessions.module.css`.

Both forms were broken on purpose, and all 122 component tests passed.

## Proposed fix

In the story `WayToTheSettings`, go back through "Sessions" where the window is wide, and expect `aria-current="page"` on it. Compare the two panels in a story of the wide window, and add one more width to `BothForms`.
