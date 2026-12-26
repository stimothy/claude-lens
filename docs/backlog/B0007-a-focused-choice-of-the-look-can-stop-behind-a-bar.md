---
id: "B0007"
area: Product
summary: "On the page for the settings, a choice of the look that gets the focus of the keyboard can stop partly behind the header or the footer, with a large text by up to 22 pixels."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-26T18:48:01Z
---

# A focused choice of the look can stop behind a bar

## Impact

A user of the keyboard with a large text sometimes sees the first line of a focused choice cut off by a bar. The focus can always still be found, but the Commander has the bars cover nothing that has the focus.

## Details

This goes against [Frame of the web app](../design/0023-frame-of-the-web-app.md), which keeps what has the focus clear of the bars. The browser scrolls to the radio button, and the frame leaves 8 pixels beside each bar for it, in `packages/web/src/frame/use-room-for-bars.ts`. The outline of the focus stands around the whole label, in `packages/web/src/settings/look/choices-of-look.module.css`, and reaches past those 8 pixels.

A walk of 847 key presses for each size, at window heights from 300 to 900 pixels, gave this.

| Text | Width of the window | Presses that were cut | Worst case |
| --- | --- | --- | --- |
| 16 pixels | 320 and 390 pixels | 5 or 6 | 4.8 pixels of the outline |
| 16 pixels | 1200 pixels | 0 | none |
| 24 pixels | 320 pixels | 55, of which 17 cut into the box | about 22 pixels, the first line of a name of two lines |
| 24 pixels | 390 pixels | 34 | 8.8 pixels |
| 24 pixels | 1200 pixels | 22 | 8.7 pixels |

The Proofmaster and the Raider of the final review both found it. The story `BetweenTheBars` walks only the list of sessions.

## Proposed fix

A `scroll-margin-block` of 2rem on the radio button removed every cut in the walk. `isNewlyCovered` measures only the button, so a header that grows by a notice can still cover the label: measure the label there in the same change. Add a story of this page at a text of 24 pixels that compares the label and its outline with the bars.
