---
id: "Q0014"
area: Security
question: "Does a failed run of the tests of the whole flow in CI upload its trace?"
rank: R1
priority: P4
raisedBy: Forgemaster
createdAt: 2026-12-25T15:46:20Z
---

# Trace of a failed run of the whole flow

## Context

The tests of the whole flow run in a real browser, as the check `End-to-end tests`. When one fails on the hosted runner, Playwright can keep a trace: the page as it was at each step, its requests and what the test did. It shows far more than a log, and a failure that shows only on the hosted runner, such as the one that a wider font caused in the component tests, is hard to find without it. A trace that is uploaded can be downloaded by anybody with a GitHub account for as long as it is kept, because the repository is public. Uploading it publishes something, so the Commander decides.

## Details

The runner has no real sessions: every session in a trace is one that the test made up. In the Forgemaster's trial a trace had 132 KB and held neither a real session nor the name of a user. Until the Commander has answered, a failed run uploads nothing and writes to its log what the command wrote, what the proxy noted, how long each wait took and what each page showed as text. Nothing waits for the answer.

## Options

- **A. Upload nothing.** The log has to be enough. This is built.
- **B. Upload the trace of a failed run, kept for 7 days.** A failure on the hosted runner can be looked at step by step. Whatever a later test writes into a page is then public for that time, so every test has to keep to made-up data, as the rules already ask.
