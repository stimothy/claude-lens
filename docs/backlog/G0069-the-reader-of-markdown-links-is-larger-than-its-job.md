---
id: "G0069"
area: Checks
summary: "The test of the links of the documentation reads Markdown with 139 lines of its own, where two plain patterns find the same links and can hide none."
priority: C4
foundBy: Assayer
createdAt: 2026-12-26T18:48:01Z
---

# The reader of Markdown links is larger than its job

## Impact

Whoever has to change the test reads a small parser of Markdown first. Nothing is checked wrong.

## Details

`doc-links.test-helper.mjs` grew to answer four points of a review: links by reference, targets in angle brackets, fences of tildes and indented ones, and code over several lines. It holds to the rule that the test may report a link that is none and never hides a dead one. The validator of the final review tried three forms on the 38 cases of the test, on the 34 documents and on random texts, with a second parser as the judge.

| Form | The 38 cases | The documents | Hides a real link |
| --- | --- | --- | --- |
| As built | all 38 | 659 links | never in 60,000 texts |
| Two plain patterns | 28, and the other 10 report an example as a link | the same 659 | never in 60,000 texts |
| A rule on the parser of the Markdown linter | 37 | the same 659 | in 84 of 8,000 texts |

The two patterns leave nothing out, so they cannot hide a dead link, and links by reference and targets in angle brackets stay checked. An example in a fence or in code over several lines is then reported when its target does not exist, and no document has one today. The parser of the linter takes `$...$` for a formula and misses a link between two costs, and a comment that turns the linter off would silence the rule, so that form is turned down: to put it in the place of the test would weaken a check.

## Proposed fix

Replace the reader by the two patterns, and have [Markdown linting](../design/0002-markdown-linting.md) say in one sentence that an example of a link is written so that its target exists.
