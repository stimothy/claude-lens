---
id: "G0053"
area: Product
summary: "The color of links and buttons is not held apart from the colors for success, warning and error. In all six sets for color blindness the provisional color for success, which marks a running session, looks like the color of links."
priority: C3
foundBy: Scout
createdAt: 2026-12-26T08:14:36Z
---

# The color of links is in no group of the check of told-apart colors

## Impact

A person who has chosen a set for protan, deutan or tritan vision sees "Running" in nearly the color of a link or a button. The word and the dot beside it still say what it is, so nothing is hidden, but the color no longer helps. The test that holds colors apart does not see it, because the color of links is not in its group yet.

## Details

[D0119](../decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart) puts the color of links into one group with the colors for success, warning and error, in which any two are at least 15 apart. With the provisional colors, success and links are between 3.3 and 13.8 apart in the six sets for color blindness, as worked out with the published matrices. Choosing colors is the Commander's, by a pick from drafts, so the change that added the test moved none. The color stands on the list of colors in no group in [color-groups.test-helper.ts](../../packages/web/src/theme/told-apart/color-groups.test-helper.ts), with this reason beside it. [Web app](../design/0010-web-app.md#colors-that-can-be-told-apart) describes the check.

## Proposed fix

The change that brings the final colors moves `action` from the list into the second group, and chooses colors that pass. The branch of the drafts already holds the full group, so no draft is shown that fails it.
