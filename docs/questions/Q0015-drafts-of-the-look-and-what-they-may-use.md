---
id: "Q0015"
area: Product
question: "What are the drafts of the look, and may they use a font or icons that the project does not have yet?"
rank: R1
priority: P2
raisedBy: Scout
createdAt: 2026-12-26T06:50:38Z
---

# The drafts of the look and what they may use

## Context

The second milestone opens with two or three drafts of the look, from which the Commander picks, as [D0030](../decisions/2026-12-24.md#d0030-the-commander-picks-the-look-from-drafts) says. The [study](../study/S0002-look-themes-and-settings.md#the-drafts) plans them. Before a Forgemaster draws them, it has to know in which directions to draw and what it may draw with. Taste and every new package or font are the Commander's alone.

## Details

Three points, which can be answered in one line such as "1A, 2A, 3A". The change that draws the drafts waits for them. Nothing else does. Every draft has to pass the checks before it is shown. One of them limits the choice of colors: within the lines of a chart, and within the colors for success, warning, error and links, two colors of a set have to be at least 15 apart for the color vision that the set is for, as [D0119](../decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart) says. That figure is the Commander's to change.

## Options

1. **What the drafts are.** Each draft is a whole look: colors in all eight sets, type, spacing, header, footer, logo, the list, the page of a session, the notices and the page for the settings.
   - **A. Three drafts that differ in layout as well as color:** "Quiet" with much white space, thin lines and one accent color; "Instrument", dense and exact, with panels and figures in columns; and "Bold", with a strong accent, large figures and clear blocks. The choice then tells much about taste.
   - **B. Only two of them,** which the Commander names. It is quicker, with less to choose from.
   - **C. The three, of which one follows a product whose look the Commander likes** and names. It is the surest way to a look that pleases.

   The Quartermaster recommends A, or C if a product comes to mind.
2. **A font of its own.** The font decides much of a look, so the drafts have to be drawn in the right one.
   - **A. No, the font of the system,** as today. Nothing is added and text looks native. The pages look slightly different on each system. A font can still come later.
   - **B. Yes, one open-source font as files in the project.** The tool looks the same everywhere. It costs a download, the text of a license in the repository and a somewhat slower first view. The Quartermaster would name the font and its license for a second yes.
   - **C. Only in one draft,** to see whether it is worth it. The download happens for the drafts alone, and the pick decides.

   The Quartermaster recommends A, because the effect can be judged on real pages later and nothing has to be undone then.
3. **Small icons,** such as one for the settings or for light and dark.
   - **A. The project draws the few that it needs,** in the way of the logo. This fits up to about ten simple icons.
   - **B. A package of icons, such as `lucide-react`.** Designers drew them and they match each other, for one more dependency to keep up to date.
   - **C. No icons, only words.** This is the clearest and takes the most room in a narrow header.

   The Quartermaster recommends A.
