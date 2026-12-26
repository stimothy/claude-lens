---
id: "Q0018"
area: Product
question: "Where is a choice that is made on the page for the settings kept: in the browser, in the settings file of the tool, or in both?"
rank: R3
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T06:50:38Z
---

# Where a choice on the settings page is kept

## Context

The page for the settings sets the theme and the color vision. Today the browser keeps both, as [D0116](../decisions/2026-12-25.md#d0116-the-web-app-is-one-page-with-real-paths-and-the-linter-lists-its-topics) says, and the tool never writes its own settings file. The [study](../study/S0002-look-themes-and-settings.md#the-page-for-the-settings) weighs three places. The last change of the milestone needs the answer.

## Details

The Quartermaster suggests a decision and a fresh Proofmaster attacks it, once no decided work is left. The Commander may answer first at any time.

## Options

- **A. The browser, as today,** with open tabs that follow a choice made in another. The first script reads the choice before anything is painted, and it works while the server is gone. Each browser and each port has its own choice.
- **B. The settings file of the tool.** One choice holds for every browser and port. The tool would write a file that the user writes by hand, and a slip in it stops the start. A write needs a route that changes something, and nothing can be chosen while the server is gone.
- **C. Both, with the browser as a copy.** This gives one choice and no flash, at the cost of all of B and a rule for when the two differ.

The Scout recommends A.
