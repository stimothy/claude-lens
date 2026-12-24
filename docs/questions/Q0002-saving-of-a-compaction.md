---
id: "Q0002"
area: Product
question: "How does the tool work out what a compaction saved?"
rank: R3
priority: P3
raisedBy: Scout
createdAt: 2026-12-24T06:40:00Z
---

# Saving of a compaction

## Context

The Commander asked to see when a session was compacted and how much the compaction saved, because the context window is paid for again as a cache read on every later API call. The third milestone shows this figure, so the question needs an answer before that milestone starts. Study S0001 raised it as its question 21.

## Details

The transcript marks each compaction with its trigger and the tokens before and after. Its "after" figure leaves out the system prompt and the tools, so the real drop in context has to be read from the API calls on both sides of the marker. The compaction itself costs a request, and the first call after it writes a new cache. What must be decided is the formula, and whether it shows a net figure that can be negative.

The history of the first series keeps the tokens of every call and every compaction marker, so either option can be worked out later for old sessions too.

## Options

- **A. The net saving.** The drop in context between the calls before and after the compaction, multiplied by the cache read ratio, for each later call up to the next compaction, minus what the compaction itself and the new cache write cost. This is what was really saved, and it can be negative right after a compaction. The Scout suggests this option.
- **B. The gross saving.** The same without subtracting the cost. It is simpler, but it makes every compaction look better than it was.
