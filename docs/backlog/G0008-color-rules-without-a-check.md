---
id: "G0008"
area: Checks
summary: "Some rules about colors are held by no check: a color given in a `.tsx` file to a component other than a chart, a color inside a block such as `@media`, a color name written with an escape, and whether the sets for color blindness can really be told apart."
priority: C4
foundBy: Assayer
createdAt: 2026-12-24T13:20:25Z
---

# Color rules that no check holds

## Impact

D0060 has every color stand in the theme, readable in all eight sets. Four ways around that pass every check today, so an unreadable or a stray color could reach a page unnoticed, above all where a component takes its colors in code.

## Details

- The test on colors reads only style sheets. A color that a `.tsx` file hands to a component is not seen. For the charts, a story reads the colors that the browser really shows, in all eight sets, and refuses one that is not of the theme. No other component has such a story.
- The story that measures contrast does not look at a color inside a block such as `@media`.
- The test does not read a color name that is written with an escape, such as `C\61nvas`.
- Whether the colors of a set for protan, deutan or tritan vision can be told apart by a person with that vision was worked out once by calculation, for provisional colors, and has no test.

[Web app](../design/0010-web-app.md#the-theme) describes the theme and what its checks cover.

## Proposed fix

Extend the test on colors to `.tsx` files, so that it holds for every component and not for the charts alone. When the Commander has chosen the look, add a test that works out how far apart the series colors of each set are for its kind of color vision.
