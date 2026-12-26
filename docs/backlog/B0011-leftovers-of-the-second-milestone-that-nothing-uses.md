---
id: "B0011"
area: Product
summary: "The second milestone left a color, a line of a style sheet, a property of the logo and a story that nothing uses."
priority: C4
foundBy: Assayer
createdAt: 2026-12-26T18:48:01Z
---

# Leftovers of the second milestone that nothing uses

## Impact

Nothing a user sees is wrong. Whoever works on the web app reads and keeps up things that have no use, and the document on the web app describes a color as in use that is not.

## Details

- The color `--color-action-text`, in `theme.css`, `theme-colors.stories.tsx` and `color-groups.test-helper.ts`. [Web app](../design/0010-web-app.md) names a filled button for it, and the app has none.
- `max-width: none` in `table-of-windows.module.css`.
- The property `name` of `Logo`, with its story `OnItsOwn` and its sentence in [Frame of the web app](../design/0023-frame-of-the-web-app.md).
- The story `HistoryUnavailable` of the page for the settings, for an answer that its route never gives.

## Proposed fix

Remove each, with what the documents say of it.
