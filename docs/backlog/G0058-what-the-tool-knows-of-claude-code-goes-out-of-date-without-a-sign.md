---
id: "G0058"
area: Pricing
summary: "The aliases of Claude Code, its default auto-compact windows and the context windows without a suffix are kept by hand, with the day they were read. Nothing notices when an update of Claude Code changes them."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T09:30:09Z
---

# What the tool knows of Claude Code goes out of date without a sign

## Impact

After an update of Claude Code, the answer on the settings could name a default window that Claude Code no longer uses, or give a setting for `opus` to a model that the alias no longer stands for. The later page shows the day the figures were read, which is the only hint.

## Details

[Settings of Claude Code](../design/0020-settings-of-claude-code.md) lists what is kept by hand: the list of aliases in the code, and in the catalog the default auto-compact window of each model and the context window without the suffix. The script that updates the prices keeps the two figures as they are and compares them with no page, because the pages it reads say nothing of them.

## Proposed fix

Let the script that updates the prices also read the pages of Claude Code's documentation that give these figures and the aliases, and report a difference, as it does for a price. Whether it may reach those pages is the Commander's decision, because the request names only the prices.
