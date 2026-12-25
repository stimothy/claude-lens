---
id: "G0013"
area: Checks
summary: "The linter refuses an import of Vitest outside a test only in the source folders of the packages, so a TypeScript file elsewhere, such as one in `.storybook/`, can import it unnoticed."
priority: C4
foundBy: Assayer
createdAt: 2026-12-24T16:16:33Z
---

# Vitest outside the source folders

## Impact

A test under a name that the test runner does not look for never runs, and nothing reports it. The linter guards against that by refusing an import of Vitest in a file that is not a test. For TypeScript the guard covers only `packages/*/src/`, so a file with a test in another folder would be accepted and never run. No such file exists today.

## Details

[Workspace and checks](../design/0004-workspace-and-checks.md) describes the rule and now names this limit. The setup files of the component tests, `both-widths.ts` and `late-packages.ts` in `packages/web/.storybook/`, are the TypeScript files outside the source folders that import Vitest, and they have to. The gap was there before that file: the review of the change that added it found it.

## Proposed fix

Widen the rule to every TypeScript file of the project, and name the files that may import Vitest without being a test, such as that setup file, in the configuration of the linter. Change the policy test-first, as the other rules of the linter are.
