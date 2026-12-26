---
id: "B0005"
area: Product
summary: "With a percentage for auto-compact set, the page for the settings leads to a wrong conclusion on whether the percentage applies to a model, and shows the changed default without the default without settings."
priority: C3
foundBy: Recruit
createdAt: 2026-12-26T18:48:01Z
---

# A set percentage misleads on the page for the settings

## Impact

A user who has set `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` reads the page to learn what it does. The figures are right, but the texts around them lead to the conclusion that the percentage does not apply to models to which it does apply, and a default of 1,000,000 stands there without a word that it is not the usual one.

## Details

The figures are as [Settings of Claude Code](../design/0020-settings-of-claude-code.md) describes: with a percentage, the default window of a model is its whole context window, and the page shows no moment of compaction, by design. Two things are wrong.

- **The sentence on where the percentage counts.** The page says that the percentage counts "only for a model that it compacts before the context window is full". Opus 4.6 and Sonnet 4.6 without `[1m]` show a context window of 200,000 and a window of 200,000, so a reader concludes that it does not count for them, while the table in the design document says that it does. The same happens for every model with a million tokens of its own when `CLAUDE_CODE_DISABLE_1M_CONTEXT` is set too. For those models on their default the design document says "not known", and the page does not say so.
- **The default beside the changed one.** 1,000,000 stands under "Default of Claude Code" without "Default without settings: 400,000". `defaultBesides` in `packages/web/src/settings/windows/table-of-windows.tsx` leaves out every row whose source is the default, against its own comment and against [Page for the settings](../design/0024-page-for-the-settings.md). A story holds that text as it is.

With a window set as well as a percentage, the page is right and clear enough. `README.md` says that the page "shows when Claude Code compacts", and it shows the window. Nobody has tried what Claude Code itself does with these settings: what is right rests on the design document and the documentation that it quotes.

## Proposed fix

Let the route tell for each model whether the percentage applies: yes, no or not known. Show that in the row of the model, together with the default without settings, and correct the sentence of `README.md`.
