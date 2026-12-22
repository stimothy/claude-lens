---
paths:
  - "CLAUDE.md"
  - ".claude/CLAUDE.md"
  - "AGENTS.md"
  - "README.md"
  - "docs/**"
---

# Documentation rules

This file sets how the repo's documentation is written. What the records are for, and how the War Table uses them, is described in the [war party's guide](../war-table/README.md#the-records). Read this file before editing any of these files:

- `CLAUDE.md` or `.claude/CLAUDE.md`, and `AGENTS.md`.
- `README.md`.
- Everything under `docs/`: the docs index, the design docs, the design studies, progress, the questions log, the backlog, and the decision registry with its ledgers.

These rules make one assumption about where the repo is hosted: on GitHub. The diagrams, the logins and the issues named below rely on it.

In a project the War Table is installed in, this file is replaced whenever the War Table is updated, so the project does not edit it. The project keeps its own additions to these rules, such as a process answer that changes how its docs are written, in a rule file of its own in `.claude/rules/` whose name starts with `documentation-`. These rules call it the project's own documentation rule. Read it together with this file. Where the two differ, the project's own documentation rule governs, and it names the rule of this file that it changes. A project that has none creates `.claude/rules/documentation-project.md` when it first needs one, with `paths` front matter that covers at least the files listed above, and with an opening sentence saying that it is read together with this file and governs where the two differ.

## Shared rules

### Writing

- Use a clear structure and a logical heading hierarchy.
- Write complete sentences. Avoid run-on sentences and run-on paragraphs.
- Work each change into the existing document, in the paragraph or sentence where it belongs. Never tack it onto the end. There are two exceptions: an index table takes each new row in ID order, and a decision ledger is append-only, so its new entries go at the end.
- Keep files lean. Link to other files rather than copying their content.

### Shared docs

The design docs, the design studies, progress, the questions log, the backlog and the decisions are read by humans and AI agents alike.
Write them in well-organized prose, in complete sentences, with no agent-only shorthand and no run-ons.

### Keeping docs in sync

Update in the same pull request every doc that the change affects: `README.md`, the project's instructions in `CLAUDE.md` or `AGENTS.md`, the design docs and the project's own documentation rule.
That way the change and its docs land on the default branch together.
Keep each index in sync with the front matter of the files it lists.

### Timestamps and IDs

- A timestamp is UTC, in the form `YYYY-MM-DDTHH:MM:SSZ`. Get the current one with `date -u +%Y-%m-%dT%H:%M:%SZ`.
- An ID is a 4-digit zero-padded number. Design IDs are bare, such as `0001`. All others carry a prefix: `S` for a design study, `Q` for a question, `B` for a defect, `G` for a gap and `D` for a decision, such as `Q0001`.
- A new item takes the next unused ID of its kind. Defects and gaps are numbered independently. An ID is never reused.
- Write "ID" in prose. `id` is only the front matter key.
- Rows in every index are in ID order.

### Diagrams

Use Mermaid diagrams wherever a visual aid helps explain architecture, components, flows, sequences, state, data relationships or charts.
Write them as fenced `mermaid` code blocks, which GitHub renders natively.

- A diagram supports the prose and never replaces it. Introduce it with a sentence.
- Keep each diagram small and focused, and split large ones.
- Pick the fitting type: `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`, `classDiagram` and so on.

### Who decides

Ranks are defined by the [chain of command](../war-table/README.md#the-chain-of-command) in the war party's guide.
R1 and R2 decisions are the Commander's alone. R3 and R4 decisions are settled as the chain of command says: the Quartermaster suggests a decision and a fresh Proofmaster attacks it, the decision stands only if the two agree, and an R4 decision first waits in the Commander's queue until its date.
An agent makes an R5 decision alone and reports it. The Quartermaster records it under the role of the agent that made it, such as `Forgemaster`, and tells the Commander it is theirs to change. An agent's role is the one it is acting in, such as `Forgemaster` or `Scout`. An agent that deals with the Commander directly is acting as the Quartermaster, whether or not it was started as one. An R6 choice is not recorded.
The Quartermaster still records a decision the Commander made, quoting the Commander's words.

## Entry points

### CLAUDE.md and AGENTS.md

- One of `CLAUDE.md` and `AGENTS.md` holds the project's instructions. Here `CLAUDE.md` means the one at the root of the project or `.claude/CLAUDE.md`, whichever the project uses. A project needs only the one that holds its instructions.
- When `CLAUDE.md` holds the instructions and the project also has an `AGENTS.md`, that `AGENTS.md` points to `CLAUDE.md` and holds no instructions of its own.
- When `AGENTS.md` holds the instructions and the project also has a `CLAUDE.md`, that `CLAUDE.md` imports `AGENTS.md` and holds no instructions of its own. The import is the path after an `@`, written outside backticks, such as `@AGENTS.md` in a root `CLAUDE.md` or `@../AGENTS.md` in `.claude/CLAUDE.md`. A sentence or a link is not enough, because when both files exist Claude Code reads only `CLAUDE.md`, and it reads `AGENTS.md` only through the import.
- The file that holds the instructions is the entry point for AI agents: how to work in the repo and find your way around it.
- Write it dense and imperative, with exact commands and paths. It points to `docs/README.md` (the docs index) for the docs.

### README.md

- It is the entry point for humans: what the repo is, how to set it up, how to find your way around, and how to develop in it.
- Write it in well-written prose. It points to `docs/README.md` (the docs index) for all other documentation.

### Docs index

- `docs/README.md` is the index of `docs/`. It links each directory and doc and explains what each is for.
- It has no front matter.
- Update it in the same pull request that adds, renames or removes a directory or doc under `docs/`.

## Design docs

Design docs in `docs/design/` describe what the system is and how it works.
`docs/design/README.md` is their index, not a design doc: it has no front matter and no `NNNN` name, and the rules below for naming, front matter and body do not apply to it.

### Index

`docs/design/README.md` holds a table with the columns ID (linked to the file), Title, Description, Created At and Updated At.

### Naming

- Name files `NNNN-<kebab-title>.md`.
- Each file covers one major topic.

### Front matter

Every doc starts with YAML front matter holding exactly these keys:

- `id`: the ID as a quoted string, such as `"0001"`.
- `title`: the document title.
- `description`: one or two sentences. Quote the value if it contains a colon.
- `createdAt`: a UTC timestamp. It never changes.
- `updatedAt`: a UTC timestamp. Set it to the current time on every edit.

### Body

The body is written in prose and follows the front matter with an H1 that repeats the title. Use [diagrams](#diagrams) where they help.

When a file grows past about 300 lines, split it by subtopic:

- One subtopic keeps the original file and ID.
- Each other subtopic moves to a new file with the next IDs, in order.
- Cross-link the files that came from the split.

### Lifecycle

To retire a doc, delete it and its index row in the same pull request, remove each link to it from the decision ledgers as described under [Decisions](#decisions), and say why in the pull request description.
Its ID is never reused.

## Design studies

Design studies in `docs/study/` are written before the work they study begins.
Work that spans more than one pull request needs a study. Work that fits in one pull request needs none.
`docs/study/README.md` is their index, not a study: it has no front matter and no `SNNNN` name, and the rules below do not apply to it.

### Index

`docs/study/README.md` holds a table with the columns ID (linked to the file), Title, Description, Created At and Updated At. Each row holds the values of its study's front matter.

### Naming

Name files `SNNNN-<kebab-title>.md`, such as `S0001-short-title.md`.

### Front matter

Every study starts with YAML front matter holding exactly these keys:

- `id`: the ID as a quoted string, such as `"S0001"`.
- `title`: the study title.
- `description`: one or two sentences. Quote the value if it contains a colon.
- `createdAt`: a UTC timestamp. It never changes.
- `updatedAt`: a UTC timestamp. Set it to the current time on every edit.

### Body

The body is written in prose and follows the front matter with an H1 that repeats the title. It has these sections, in this order:

- `## Request`: what is being studied and its goal.
- `## Current state`: what exists today that the work touches.
- `## Approach`: the approach proposed, and the alternatives that were weighed.
- `## Changes`: the split into small changes, each reviewable alone.
- `## Questions`: each decision the work needs, with a suggested rank and priority. Once a question is logged, link its file.
- `## Risks and out of scope`.

The Scout writes a study for a large topic.

### Lifecycle

A study is committed and merged to the default branch before the work it studies begins.
It is a working artifact: the last pull request of the series it studied deletes the file and its index row, once what is worth keeping has moved into the design docs and the decisions. The same pull request removes each link to the study from the decision ledgers, as described under [Decisions](#decisions).

## Progress

`docs/PROGRESS.md` shows where work stands right now. It holds only current, unfinished work, and it has no front matter.

### Sections

It has four fixed sections, in this order:

- `## In progress`: work being done now.
- `## Waiting on the Commander`: work that needs a decision or input from the Commander.
- `## Up next`: work that is ready to start, in the order it should be picked up.
- `## Blocked`: work that cannot start or continue because of something other than the Commander, together with its blocker.

Each section opens with one short sentence on what belongs there. An empty section then says "Nothing right now."

### Items

- Add an item only for work that spans more than one pull request or session, or that waits or is blocked.
- Use short bullets, each a complete sentence. Each blocked item names its blocker.
- An item that waits on or is blocked by a question links to the question's file in `docs/questions/` when one is logged.
- An item that fixes a logged defect or gap links to that item's file in `docs/backlog/`.

### Lifecycle

- Update the file when work starts, when it waits on the Commander, and when it gets blocked or unblocked.
- The pull request that lands an item on the default branch removes it. Never keep finished items or history.

## Questions

`docs/QUESTIONS.md` and the files in `docs/questions/` log the open questions that must be answered for current or upcoming work.

### Index

- `docs/QUESTIONS.md` is the index. It has no front matter, and `docs/questions/` has no README.
- It holds a table with the columns ID (linked to the question file), Area, Question (one or two sentences), Rank (`R1` to `R6`), Priority (`P1` to `P4`), Raised By and Created At.

### Naming

Name files `QNNNN-<kebab-title>.md`, such as `Q0001-short-title.md`.

### Front matter

Every question file starts with YAML front matter holding exactly these keys. Their values are the ones shown in the `docs/QUESTIONS.md` index row:

- `id`: the ID as a quoted string, such as `"Q0001"`.
- `area`: the part of the system or project the question concerns.
- `question`: one or two sentences. Quote the value if it contains a colon.
- `rank`: `R1` to `R6`, as defined by the [chain of command](../war-table/README.md#the-chain-of-command).
- `priority`: `P1` to `P4`, as defined in the [question priorities](../war-table/README.md#question-priorities) of the war party's guide.
- `raisedBy`: `Commander` when it is the Commander, the agent's role such as `Quartermaster` for an agent, or the GitHub login for any other person. An agent is never named by its model, so never `Claude`.
- `createdAt`: a UTC timestamp.

### Body

The body is the specification of the question, in prose. It starts with an H1 holding a short title, followed by these sections:

- `## Context`: why the question matters and which work needs it.
- `## Details`: what exactly must be decided, and any constraints.
- `## Options`: the known options and their trade-offs, if there are any.

Use [diagrams](#diagrams) where they help.

### Lifecycle

The log holds only open questions and is not a history. A question leaves it in one of two ways.

Answering a question takes these steps, all in the same pull request:

- Record the answer as a decision in that day's ledger and in the registry, as described under [Decisions](#decisions). The decision names the question by its ID as plain text, as described under [Entries](#entries).
- Work the answer into the docs it affects: the relevant design doc or, for a process answer, the project's instructions, `README.md` or the project's own documentation rule.
- Update each `docs/PROGRESS.md` item that links to the question. Point it at the decision's ledger entry and move it to the section it now belongs in.
- Delete the question file and its index row.

To withdraw a question that no longer needs an answer, the pull request that makes it moot deletes its file and index row, and the pull request description says why.

## Backlog

`docs/BACKLOG.md` and the files in `docs/backlog/` log the open defects and gaps: things that do not work as intended and things that are missing.

### Index

- `docs/BACKLOG.md` is the index. It has no front matter, and `docs/backlog/` has no README.
- It holds two tables, Defects and Gaps, with the columns ID (linked to the item file), Area, Defect (in the Defects table) or Gap (in the Gaps table) in one or two sentences, Priority (`C1` to `C4`), Found By and Created At.

### Naming

Name defect files `BNNNN-<kebab-title>.md` and gap files `GNNNN-<kebab-title>.md`, such as `B0001-short-title.md`.

### Front matter

Every item file starts with YAML front matter holding exactly these keys. Their values are the ones shown in the `docs/BACKLOG.md` index row:

- `id`: the ID as a quoted string, such as `"B0001"` or `"G0001"`.
- `area`: the part of the system or project the item concerns.
- `summary`: one or two sentences. Quote the value if it contains a colon.
- `priority`: `C1` to `C4`, as defined in the [backlog priorities](../war-table/README.md#backlog-priorities) of the war party's guide.
- `foundBy`: `Commander` when it is the Commander, the agent's role such as `Quartermaster` for an agent, or the GitHub login for any other person. An agent is never named by its model, so never `Claude`.
- `createdAt`: a UTC timestamp.

### Body

The body is the specification of the item, in prose. It starts with an H1 holding a short title, followed by these sections:

- `## Impact`: who or what is affected, and how badly.
- `## Details`: for a defect, the steps to reproduce and the expected versus the actual behavior. For a gap, what is missing and what is wanted. When the item came from a GitHub issue, link the issue here.
- `## Proposed fix`: the known approaches and their trade-offs, if there are any.

Use [diagrams](#diagrams) where they help.

### Lifecycle

The log holds only open items and is not a history.

- Bug reports and feature requests arrive as GitHub issues. When the Commander accepts one, log it as a defect or gap whose Details link the issue. The pull request that fixes it closes the issue.
- While an item is being worked on, its entry in `docs/PROGRESS.md` links to the item file.
- Delete the item file and its index row in the same pull request that fixes it.
- Whenever an item file is deleted, the same pull request removes each link to it from the decision ledgers, as described under [Decisions](#decisions).
- An item that will not be fixed, is invalid, or duplicates another item is deleted along with its index row. The pull request description says why, and names the duplicate where there is one.

## Decisions

`docs/DECISIONS.md` is the registry of standing decisions, and `docs/decisions/` holds the daily ledgers that record every decision in full.
See [Who decides](#who-decides) for whose decisions these are.

### Registry

- `docs/DECISIONS.md` is the registry. It has no front matter.
- It holds a table with the columns ID, Area, Decision (one or two short sentences that summarize the decision), Decided By and Created At. The decision's context, specification and details belong in its ledger entry, not in the registry.
- The ID cell links to the decision's section in its ledger, such as `[D0001](decisions/2026-12-17.md#d0001-short-title)`.
- It lists standing decisions only. Remove a row in the same pull request that replaces or removes its decision.
- Keep each row in sync with the metadata of its ledger entry.

### Ledgers

- There is one file per UTC day with at least one decision, named `YYYY-MM-DD.md`. Its H1 is the date.
- Its front matter holds exactly these keys:
  - `date`: the date as a quoted string, such as `"2026-12-17"`.
  - `decisions`: a YAML list of quoted IDs, such as `["D0001", "D0002"]`.
- `docs/decisions/README.md` is the ledger index. It has no front matter and holds a table with the columns Date (linked to the ledger file) and Decisions, such as `D0001–D0004`, or a comma list when the IDs are not contiguous.
- Add the ledger's row in the same pull request that adds its first decision.

### Entries

Each decision is one section in its day's ledger, headed `## DNNNN: <short title>`. The heading gives a stable anchor, such as `#d0001-short-title`, which the registry links to. Never rename a heading once it is linked.

Directly under the heading, a list holds the metadata:

- Area: the part of the system or project the decision concerns.
- Decision: the same one or two short sentences as in the registry.
- Decided By: `Commander` when it is the Commander, the agent's role such as `Quartermaster` for an agent, or the GitHub login for any other person. An agent is never named by its model, so never `Claude`.
- Created At: a UTC timestamp.
- Status: one of these three forms, where the ID and dates are illustrative:
  - `Standing`
  - `Replaced by [D0007](2027-01-03.md#d0007-short-title) on 2027-01-03T10:00:00Z`
  - `Removed on 2027-01-03T10:00:00Z: <reason>`

The entry then has these subsections:

- `### Context`: what led to the decision, including the question, recommendation or options it answered. Quote or summarize them so that a short answer can be understood. When the decision replaces another, link the old entry here.
- `### Details`: the full specification of the decision.
- `### Commander's words`: required when the Commander decided. Quote their words verbatim as a blockquote, without fixing typos or wording. When the answer is short, such as "go with your recommendation", also quote the message they replied to. Omit this subsection for decisions made by an agent.
- `### Consequences`: what changes as a result, linking each doc the decision updated.

An entry names a design study, a question or a backlog item by its ID as plain text, such as `S0001`, and never links its file, because that file is deleted once its work is done. A deleted file can still be found in the Git history by its ID, because its name starts with the ID.

### Lifecycle

A ledger is append-only history. Never delete or rewrite an entry. In an old entry, only the Status line and a link whose target is gone ever change.

- To replace a decision, record a new decision in today's ledger, and have its Context link the old entry. In the same pull request, set the old entry's Status to the `Replaced by` form and remove the old row from the registry.
- To remove a decision, set its Status to the `Removed` form with the reason, and remove its registry row in the same pull request.
- When a pull request deletes a file that a ledger entry links to, it removes each such link and keeps its text, so that `[S0001](../study/S0001-short-title.md)` becomes `S0001`. Only the brackets, the parentheses and the target are removed. The text stays character for character, and nothing else in the entry changes. When the pull request moves or renames the file instead, it changes only the link's target to the new path. When it renames or removes a heading that a ledger entry links to, it changes only the link's anchor to the new one, or removes the anchor when the section is gone.
- A pull request that finds such a link left broken by an earlier pull request fixes it the same way.
- A link inside a quotation of the Commander's words is never changed. The pull request description lists each entry it changed this way.
