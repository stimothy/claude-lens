---
id: "G0029"
area: Product
summary: "With a text size of 24 pixels or more, the list of themes in the header reaches past the edge of a window 320 pixels wide in a wide font."
priority: C4
foundBy: Proofmaster
createdAt: 2026-12-25T11:12:06Z
---

# The header passes the edge at a large size of text

## Impact

A user who has set a large size of text in the browser and keeps a narrow window sees the choice of the theme cut off at the right edge, or has to scroll sideways on every page.

## Details

A reviewer measured it in the wide font of the component tests at a text size of 24 pixels. At the usual size of 16 pixels the header fits, which every story of a whole page holds at 320 pixels. No story draws a page at another size of text. [Web app](../design/0010-web-app.md) describes the frame.

## Proposed fix

Let the choices of the header shrink to the room they have, and add a story that draws the frame at a large size of text. It fits best with the look of the header in the second milestone.
