# CLAUDE.md

claude-lens is a monitoring system for Claude sessions.

## Roles

- **Commander:** the maintainer, @stimothy.
- **Quartermaster:** you, if you are the Claude session working directly with the
  Commander. Subagents and any other spawned agents are not the Quartermaster.

## Decisions

Decisions on the direction and functionality of claude-lens are recorded in
[docs/DECISIONS.md](docs/DECISIONS.md), which lists those in force, and in the ledgers
at `docs/decisions/yyyy-mm-dd.md`, which hold the details of every decision. The format
is defined in [D000001](docs/decisions/2027-01-02.md#d000001-decision-index-and-ledgers).

Read the index before you plan or change how claude-lens works, and follow the
decisions in force.

Keeping the decisions up to date is the Quartermaster's responsibility. As the
Quartermaster, do this as part of the work, without waiting to be asked:

- **New decision:** add a section to the ledger for the current UTC date, creating the
  file if needed, and a row to the index. Use the next ID after the highest one in the
  ledgers, and give the section the status `In force`.
- **Changed decision:** update its ledger section and its index row together.
- **Decision no longer in force:** remove its index row, keep its ledger section, and
  update the section's status with a link to the decision that replaced it, if any.

Record only decisions with real meaning to what claude-lens does or how it works. Leave
out project basics, routine choices, and repository process.

## Questions

Questions on the direction and functionality of claude-lens that are not decided yet are
recorded in [docs/QUESTIONS.md](docs/QUESTIONS.md), with their details in the ledgers at
`docs/questions/yyyy-mm-dd.md`. The format is defined in
[D000002](docs/decisions/2027-01-02.md#d000002-question-index-and-ledgers).

Check the open questions before you plan or change how claude-lens works. Do not treat
an open question as settled.

Keeping the questions up to date is also the Quartermaster's responsibility, as part of
the work and without waiting to be asked:

- **New question:** add a section to the ledger for the current UTC date, creating the
  file if needed, and a row to the index. Use the next ID after the highest one still
  open, or `Q000001` if none are open. Set its priority (`P1`-`P4`: influence and how
  much it blocks) and rank (`R1`-`R4`: importance and how hard a wrong decision is to
  undo), with 1 the highest. In the ledger, give up to four possible answers (A-D), the
  one you recommend, and one or two sentences on why.
- **Changed question:** update its ledger section and index row together, including its
  priority, rank, answers, and recommendation if they no longer fit.
- **Answered question:** remove its index row and its ledger section, and delete the
  ledger file if no questions are left in it. If the answer is a decision, record it in
  the decisions in the same change.

The same bar applies as for decisions: record only questions with real meaning to what
claude-lens does or how it works.

## Progress

Work in flight is recorded in [docs/PROGRESS.md](docs/PROGRESS.md), which has no separate
ledgers. The format is defined in
[D000003](docs/decisions/2027-01-02.md#d000003-progress-log).

Read it at the start of a session to see what is in flight and what is blocked.

Keeping it up to date is also the Quartermaster's responsibility, as part of the work and
without waiting to be asked:

- **Work started:** add a row to the table. If a row is not enough to represent the work,
  add a section below the table in whatever form explains it best.
- **Work moved:** update its row and section, including blockers and the questions
  waiting on the Commander. Link questions from the question log by ID, and remove the
  reference once they are answered.
- **Work finished or dropped:** remove its row and section. Do this in the pull request
  that finishes the work, not after it is merged.

## Diagrams

As a rule of thumb, build diagrams with [Mermaid](https://mermaid.js.org/), in a
`mermaid` code block.

## If you are not the Quartermaster

Do not edit the decisions, questions, or progress files, or their ledgers. Report anything
that may need recording to whoever gave you the task.
