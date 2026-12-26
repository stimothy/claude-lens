---
id: "Q0037"
area: Product
question: "How does the page show what a compaction saved, when the request of the compaction itself is in no transcript?"
rank: R4
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T19:07:10Z
---

# What a compaction saved when its own request is not known

## Context

The Commander decided that what a compaction saved is its net saving ([D0133](../decisions/2026-12-26.md#d0133-what-a-compaction-saved-is-its-net-saving)). [A session in depth](../study/S0004-a-session-in-depth.md) found that the request of a compaction is in no transcript, and that Claude Code's total cannot tell it apart. The cost side of the net saving is therefore never fully known, for any of the 89 real compactions that were seen. Changes 1, 5 and 12 of the study need the answer. It makes the Commander's decision more exact, so the Commander should see it first.

## Details

What is known for each compaction: the drop of the prompt, what that saved on each later call, and what the first call after it wrote anew to the cache. When the unknown request is estimated as reading the whole conversation from the cache and writing a summary of the length that the transcript shows, it was about 5% of the saving on later calls in the middle case, and 16% or less in nine of ten. The page shows every part in a column of its own in any case. The Quartermaster suggests option A. The question waits for the Commander until change 5 of the study is the next work that is left, and is then settled as the chain of command says, with a fresh Proofmaster attacking the suggestion.

## Options

- **A. An estimate that says so.** The page shows "about" with the net saving, and names the estimated part beside the known ones.
- **B. Two bounds,** such as "Between 900,000 and 1,300,000". It is always true and harder to read.
- **C. Without the request.** "Saved before its own request", never called net. It claims nothing, and is always too high.
