---
id: "Q0035"
area: Product
question: "Can the Commander make one throwaway session that meets an API error, so that the form of its rows can be read?"
rank: R1
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T19:07:10Z
---

# A throwaway session that meets an API error

## Context

The request asks that the tool handles API errors. The form of the row of an error is known only from public reports: none of the 747 transcripts that the Scout looked at holds one. Change 12 of [A session in depth](../study/S0004-a-session-in-depth.md) shows errors. Making a session is work outside the project, so it is asked of the Commander.

## Details

An agent would read only the form of the rows of that one session, as with the earlier throwaway session: names of types and fields, and counts.

## Options

- **A. Yes.** For example, the Commander starts Claude Code in an empty folder, turns the network off, sends a prompt, waits for the error, turns the network on and goes on. It takes minutes, and also shows whether Claude Code writes a row for each attempt that it repeats. The Scout and the Quartermaster suggest this option.
- **B. No.** The page is built on public reports with made-up rows, and says "None seen" until an error comes. If the form is another, the reader has to be mended then, and errors whose transcript is gone are lost.
