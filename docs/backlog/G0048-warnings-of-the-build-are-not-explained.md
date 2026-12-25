---
id: "G0048"
area: Build
summary: "The build prints about 200 lines with warnings that are harmless, and the README does not say so, so a first-time user can think that it has failed."
priority: C4
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The warnings of the build are not explained

## Impact

Somebody who sets the tool up for the first time sees many warnings and may stop there or look for a mistake. The build has worked, and its last line says so.

## Details

In a trial, `npm run build` printed 206 lines and ended with the code 0. 17 of them were warnings about `"use client"` in installed packages, and one was about the size of a file. The last line began with `✓ built`. `README.md` says nothing of the output.

The warning about the size stays visible on purpose, as [D0112](../decisions/2026-12-25.md#d0112-the-page-of-a-session-draws-how-its-bite-and-its-cost-grew-in-two-charts-and-a-table) says.

## Proposed fix

Add one sentence to "Setting up" in `README.md`: the build prints warnings about `"use client"` and about the size of a file, which are harmless, and it has worked when its last line begins with `✓ built`. This can go into one change with [G0037](G0037-readme-does-not-say-what-is-kept-or-how-to-remove-it.md) and [G0045](G0045-readme-shows-no-way-without-npm-link.md).
