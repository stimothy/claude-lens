---
id: "G0054"
area: Checks
summary: "The tests that let only the theme name a color read the code without running it, so some colors get past them: a name beside a name that asks for no color, a misspelled name of a theme color in code, a theme color that is given another value, and a color in `index.html` or in an image."
priority: C4
foundBy: Assayer
createdAt: 2026-12-26T08:14:36Z
---

# Colors that the tests on colors do not see

## Impact

A stray color, or a color that no set of the theme holds, could reach a page unnoticed in a few rare ways. Each needs a mistake that a review can see, and none has happened.

## Details

[Web app](../design/0010-web-app.md#the-theme) lists what the test on the names of colors knowingly leaves to the review. The reviews of that test found these ways past it and past the other checks:

- In code, the test asks only the nearest name around a string whether a color is meant. `AXIS_COLORS = { dark: "Canvas" }` gets past, because the nearest name is `dark`.
- A misspelled name of a color of the theme in code, such as in the constant that hands the charts their axis color, is seen by no check. The check of the built page sees a misspelled name only in a style sheet.
- A style sheet or a component can give a color of the theme another value without naming a color, such as `--color-text: var(--color-border)`. No check compares the values that the browser ends up with, except for the charts.
- No check reads a color in `index.html` or in an image. The logo and the icon of the tab will be the first of these.

## Proposed fix

A story that reads the colors the browser really shows on every page, as the story of the charts does, would close the first three. The change that brings the logo decides how its colors are held, as the study of the look plans: a test that the file of the tab and the component have the same shapes, and a named exception for the colors of the file.
