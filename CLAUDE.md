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
  ledgers.
- **Changed decision:** update its ledger section and its index row together.
- **Decision no longer in force:** remove its index row and keep its ledger section.

Record only decisions with real meaning to what claude-lens does or how it works. Leave
out project basics, routine choices, and repository process.

If you are not the Quartermaster, do not edit the index or the ledgers. Report any
decision that may need recording to whoever gave you the task.
