---
id: "Q0033"
area: Product
question: "How is the page of a session laid out once it holds three charts, the calls, the compactions, the errors, the initial prompt and the recaps?"
rank: R1
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T19:07:10Z
---

# How the page of a session is laid out

## Context

Today the page of a session fits a window of 1200 by 900 pixels ([D0150](../decisions/2026-12-26.md#d0150-how-the-page-of-a-session-is-built)). With everything that the third milestone adds, it cannot. Changes 9 and 11 to 13 of [A session in depth](../study/S0004-a-session-in-depth.md) need the layout, and the look is the Commander's.

## Details

In a narrow window everything stands below each other in any case, in this order: facts, charts, prompt and recaps, compactions, calls, tokens.

## Options

- **A. One page to scroll.** At the side stand the facts and below them the initial prompt and the recaps. Beside them stand the charts with the rail, then the compactions and errors, the calls and the tokens. The facts, the three charts and the rail fit the window of 1200 by 900 together, and a story holds that. The Scout and the Quartermaster suggest this option, with the first build of the charts shown to the Commander before the other parts follow.
- **B. The same, with tabs** for the charts, the calls and the texts. Each tab fits the window. A zoom and its calls are then never in view together.
- **C. A picture first.** The Quartermaster has A drawn with made-up figures, and the Commander says what to change before it is built.
