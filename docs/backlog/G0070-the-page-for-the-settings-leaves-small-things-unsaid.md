---
id: "G0070"
area: Product
summary: "The page for the settings does not say that a set window was cut to the context window or that its figures are tokens, and several small labels of the look are unclear or differ between the page and the menu."
priority: C4
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# The page for the settings leaves small things unsaid

## Impact

A user who set a window of 300,000 or 5,000,000 sees 200,000 or 1,000,000 beside "Your setting for all models" and cannot tell why. The other points cost a moment of thought each.

## Details

- **A window that was cut.** The page is right by [Settings of Claude Code](../design/0020-settings-of-claude-code.md): a set window never passes the context window of the model. Nothing says that it was cut.
- **The unit.** With default settings, the page never says that its windows are in tokens.
- **Labels.** The choice is called "Colors" in the menu of the header and "Color vision" on the page. "Only shown" is unclear, the five lines of the sample of colors have no name, `[1m]` is not explained, and a button that shows only an icon has no hint under the pointer.

## Proposed fix

Add a line such as "Cut to the context window" below the source, which the route has to tell. Name the unit in both heads of the table. Give the choice one name, a few words to the others, and a `title` to each button of an icon.
