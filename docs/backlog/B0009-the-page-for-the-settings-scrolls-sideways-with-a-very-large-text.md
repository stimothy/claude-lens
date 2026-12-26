---
id: "B0009"
area: Product
summary: "In a window 320 pixels wide, the page for the settings scrolls sideways from a text of 30 pixels on."
priority: C4
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# The page for the settings scrolls sideways with a very large text

## Impact

A user with a very large text in a narrow window has to scroll sideways on this one page. The promised size, a text of 24 pixels, fits.

## Details

The page is 324 pixels wide at a text of 30 pixels and 345 at 32. It fits up to 29, and the other pages fit at 32 too. There are two causes: the five lines of the sample of colors do not wrap, and from 32 on the table of windows is too wide as well. The trial and the final review both found it.

## Proposed fix

Let the lines of the sample wrap, give `.look` a column of `minmax(0, 1fr)`, and let a row of the table break.
