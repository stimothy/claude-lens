---
id: "G0043"
area: Product
summary: "The look of the tables and that of the buttons stand in two style sheets each, so a change of the look has to be made twice."
priority: C4
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# The look of the tables and of the buttons stands twice

## Impact

Nobody sees a difference today. When the look changes, one of the two places can be forgotten, and two tables or two buttons then look different.

## Details

- **The tables of the page of a session.** `packages/web/src/sessions/details/table-of-tokens.module.css` and `over-time/table-over-time.module.css` beside it have the same rules for the table, its cells, its heads and its lines. The rules for a narrow window differ on purpose.
- **The buttons.** The class `button` in `packages/web/src/connection/connection.module.css:8` and in `packages/web/src/sessions/answer-notices.module.css:14` is the same to the letter.

## Proposed fix

Do nothing before the look is decided. Give the buttons one style in [the second milestone](../design/0017-roadmap.md#2-look-themes-and-settings), which brings the final look. Join the common rules of the tables in [the third milestone](../design/0017-roadmap.md#3-a-session-in-depth), which brings a third table.
