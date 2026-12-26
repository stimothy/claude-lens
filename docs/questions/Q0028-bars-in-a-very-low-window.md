---
id: "Q0028"
area: Product
question: "Do the header and the footer stay in view also in a window so low that they leave no room for the page?"
rank: R1
priority: P4
raisedBy: Forgemaster
createdAt: 2026-12-26T14:07:15Z
---

# Bars in a very low window

## Context

The Commander has the header and the footer stay in view while a page scrolls ([D0134](../decisions/2026-12-26.md#d0134-the-header-and-the-footer-stay-in-view-while-a-page-scrolls)), in their words "always visible". The frame is built so. Its build met a window in which that leaves nothing of the page. An exception to the Commander's own words is the Commander's to make, and it is a matter of look and feel. The question blocks nothing.

## Details

In a window 320 pixels wide and 150 pixels high, the header with the notice of a page that gets no updates takes 126 pixels and the footer 29. Together they are higher than the window, so the page cannot be seen until the server answers again. Such a window is what a zoom of 400% leaves on a small laptop, which a person with low vision can need. Without the notice the header takes 44 pixels there and the page keeps a strip of 77. With a text of 32 pixels in that window, the footer also lies over the button of the menu of the look, so that a mouse cannot press it.

[Frame of the web app](../design/0023-frame-of-the-web-app.md) describes how the bars stay in view.

The trial at the end of the second milestone added a measure for a window that is not low: with a text of 32 pixels in a window 320 pixels wide and 800 high, the header and the footer together take 254 pixels, nearly a third of the height.

## Options

- **A. The bars always stay.** Nothing changes. The case is rare and ends by itself when the server answers again, but while it lasts a person at a strong zoom sees no page.
- **B. In a very low window both bars scroll with the page.** Below a height that the change names, the header and the footer stand at the top and at the end of the page as they did before D0134. The page is always reachable. It is a small change and an exception to "always visible". The Forgemaster and the Quartermaster suggest this option.
- **C. In a very low window only the footer scrolls with the page.** The header with the stop button and the notice stays, and the line on the reading stands at the end of the page. It leaves more room than A and keeps the stop button at hand, but the header with the notice alone can still take most of such a window.
