---
id: "Q0021"
area: Product
question: "Do the drafts of the look stay on a branch that is deleted after the pick, or are they merged and removed later?"
rank: R3
priority: P2
raisedBy: Scout
createdAt: 2026-12-26T06:50:38Z
---

# Whether the drafts of the look are merged

## Context

The Commander picks the look from three drafts in Storybook. The [study](../study/S0002-look-themes-and-settings.md#the-drafts) asks where the drafts live until then. The change that draws them needs the answer.

## Details

The Quartermaster suggests a decision and a fresh Proofmaster attacks it, once no decided work is left. The Commander may answer first at any time. In both options the picked draft is built into the product again, with tests, and the component tests run on the drafts before the Commander sees them.

## Options

- **A. They stay on a branch that is never merged** and is deleted after the pick. The Commander looks at pictures, and at the drafts themselves in a folder that the Quartermaster prepares.
- **B. They are merged as stories and removed later.** The Commander finds them in the normal checkout. About three times the needed styles would go through full review, two thirds of it to be thrown away, and the test that lets only the theme name colors would need an exception, which only the Commander could allow.

The Scout recommends A.
