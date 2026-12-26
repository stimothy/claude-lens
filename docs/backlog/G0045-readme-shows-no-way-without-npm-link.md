---
id: "G0045"
area: Product
summary: "The README uses the command only after npm link, and does not say how to run it without a command for the whole computer."
priority: C4
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The README shows no way to run the command without npm link

## Impact

Where the folder of npm for the whole computer belongs to the administrator, a user may lack the rights for `npm link`. Others may not want a command for the whole computer. Neither finds another way in `README.md`.

## Details

Every command in `README.md` is a plain `claude-lens`, which exists only after `npm link`. After the build, `node_modules/.bin/claude-lens` in the checkout does the same, and a trial of the commands with it worked. That `npm link` fails for lack of rights was not tried, because it writes outside the project.

## Proposed fix

Add one sentence to "Setting up" in `README.md`: without the link, use `node_modules/.bin/claude-lens` in the checkout in place of `claude-lens`. This can go into one change with [G0037](G0037-readme-does-not-say-what-is-kept-or-how-to-remove-it.md) and [G0048](G0048-warnings-of-the-build-are-not-explained.md).
