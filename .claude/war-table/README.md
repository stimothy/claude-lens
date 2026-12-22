# The Claude War Table

This guide explains the Claude War Table to the people and agents of a project that uses it. It is not loaded into any session: each agent's own file in `.claude/agents/` already carries what that agent needs, and this guide gives the whole picture.

## What the War Table is

The Claude War Table is a way of building software with a team of Claude agents that one person leads. That person is the Commander, and the agents are the war party, each with a single role. The Commander says what they want, and the war party studies it, decides what it may decide, builds it, reviews it and merges it, following one process.

The War Table keeps building and checking apart: one agent builds a change, others try to find what is wrong with it, and another checks whether what they found is real. The Commander talks to one agent only, makes the decisions that are theirs to make, and is not asked to approve each step. The agents have no tool restrictions and no hooks: they are bounded by their written instructions alone.

## The Commander

The Commander is the human the War Table works for. They lead the war party and own the project it works in. Three things belong to the Commander and to no agent: the project's direction, its taste, and every call that is hard to undo. The decisions reserved for them are the ranks R1 and R2 of [the chain of command](#the-chain-of-command).

The Commander deals with one agent only, the Quartermaster. They bring an idea, a request or a standing directive, which is an instruction that stays in force until they change it. For each decision that is theirs, the Quartermaster offers up to four options, A to D, with a short reason for each and a recommendation, and an answer can be as short as "1A, 2B". The Commander may settle any question of any rank early, and may change any call an agent made alone, which the Quartermaster calls out to them, apart from purely mechanical ones, without asking them to confirm it. They never have to approve each merge, keep the records or talk to the other agents.

Most work runs without the Commander, but these always come back to them:

- a decision of rank [R1 or R2](#the-chain-of-command);
- a planned R4 question, which waits in their queue with the decision the Quartermaster suggests;
- a decision that the Quartermaster and an attacking Proofmaster could not agree on;
- a change that still has an [F1 or F2](#findings) finding open after three reviews;
- a check that still fails after three attempts to fix it, or that never finishes;
- a need for anything outside the project;
- a dependency that would serve better than building something;
- a defect or gap of priority [C1](#backlog-priorities), as soon as it is logged;
- the report at the end of each series;
- a stop near a usage limit, after which the Commander picks the work back up.

## The war party

The war party is the team of Claude agents that does the work. Each role has an agent file in `.claude/agents/`, named after it in lowercase.

| Role | What it is for |
| --- | --- |
| Quartermaster | The one long-running session and the only agent that talks to the Commander. It splits the work, briefs the other agents, handles git and pull requests, and keeps the records. |
| Scout | Reads the project and researches a large topic, then writes the design study for it. It decides nothing and builds nothing. |
| Forgemaster | Builds one change in its own worktree, with its tests and documentation, and brings it to a tested commit. |
| Journeyman | Does routine edits for a Forgemaster. |
| Apprentice | Searches and runs commands for a Forgemaster. |
| Proofmaster | The main reviewer: is this what was asked for, does it work, and has the documentation kept up? A fresh Proofmaster also attacks the decisions the Quartermaster suggests. |
| Raider | Reviews how a change could be broken or broken into, which means security and unusual cases. |
| Assayer | Reviews whether a change is sound and holds nothing it should not, which means its tests and its simplicity. A fresh Assayer also validates the other reviewers' findings and the Recruit's snags. |
| Recruit | Tries what a finished series added, as someone using it for the first time. |

The Proofmaster, the Raider and the Assayer review together as **the Gauntlet**, and a change never has more than these three reviewers. The Commander starts the Quartermaster, the Quartermaster starts everyone else except the Forgemaster's helpers, and each Forgemaster starts its own Journeymen and Apprentices. The agent that starts another chooses its model and effort for the job. Every agent answers to the agent that started it, and a question goes up that chain to the Quartermaster, which answers what it can and passes on only what the Commander alone can settle. Every agent works only inside the project, unless the Commander said otherwise.

## The process

Work comes from the Commander first. When nothing they asked for is left, the Quartermaster takes the defect or gap of highest priority from the backlog. Every piece of work then goes through four stages, which the following diagram shows.

```mermaid
flowchart TD
    request(["Commander: brings a request"]) --> decide
    backlog[("Backlog")] -->|"when no request is left"| decide
    decide["Stage 1. Quartermaster: splits the work and has each question settled by rank"] --> build
    build["Stage 2. Forgemaster: builds one change, and the reviewers check it"] --> merge
    merge["Stage 3. Quartermaster: opens a pull request and merges at the proof mark"] -->|"more changes in the series"| build
    merge -->|"last change of the series"| finish
    finish["Stage 4. Gauntlet and Recruit: try the whole series"] -->|"confirmed defects and gaps"| backlog
```

1. **Study and decide.** The Quartermaster sizes the work and splits it into small changes, each reviewable on its own. All the changes split from one request form a series. Work that spans more than one pull request needs a design study, which a Scout writes for a large topic and the Quartermaster for a small one. It is merged to the default branch before the work it studies begins and removed in the last pull request of its series. Work that fits in one pull request needs no study, because the Forgemaster's brief carries its plan. Either way, each decision the work needs becomes a question with a rank and a priority, and it is settled and recorded before the work that depends on it begins.
2. **Build and review.** One Forgemaster builds each change in its own worktree, and several can work at once. A change to documentation only, where agent and instruction files count as documentation, is reviewed by the Proofmaster alone. A change to code is reviewed by the whole Gauntlet. A fresh Assayer then validates every finding, and only confirmed findings are fixed. While a confirmed F1 or F2 finding is open, the Forgemaster fixes it and the Proofmaster reviews again, for up to three reviews in all.
3. **Pull request and merge.** The Quartermaster pushes the change, opens a draft pull request and waits for the checks. Only one pull request is marked ready at a time, because each merge leaves the others behind. A change reaches **the proof mark** when its required checks are green, on a commit that contains the latest default branch, and no F1 or F2 finding is open. A project may add conditions of its own. If the project has no automated checks, or its hosted runs are used up, a local run of the same checks counts instead. A check that fails around code the change touched is fixed first, whether the check is required or not. A change at the proof mark, with no failure left to fix, merges without asking the Commander.
4. **End of a series.** When the last change of a series has merged, a final Gauntlet reviews every diff of the series together while a Recruit tries what the series added. A final Gauntlet is skipped for a series of one pull request that already had a Gauntlet. Fresh Assayers validate what they report, the Quartermaster logs what is confirmed in the backlog, and it tells the Commander what was finished and what was found. An undisclosed security vulnerability is never logged in the backlog, because anyone who can read the project can read the backlog. It is reported to the Commander privately instead, and what to do about it is the Commander's to decide, because security is rank R1.

## The chain of command

Every decision has a rank, from what only the Commander may decide down to what any agent may simply do. If more than one rank fits a decision, the one nearest R1 counts, so a decision that is both a key design choice and hard to undo is R2.

| Rank | Kind of decision | Who settles it |
| --- | --- | --- |
| R1 | Reserved for the Commander by its kind: security; work outside the project; spending above a cap; publishing, such as releases, packages and deploys; adding, upgrading or removing dependencies, or downloading other software; skipping, weakening or removing a check; which checks are required; the project's direction; taste, look and feel. | The Commander only. |
| R2 | Reserved for the Commander by its weight: anything hard to undo. | The Commander. |
| R3 | Other key decisions that shape behavior or design. | The Quartermaster suggests a decision and a fresh Proofmaster attacks it. It stands if the two agree within two rounds. If not, the Commander decides, with both arguments in front of them. |
| R4 | Planned questions, seen far enough ahead of the work that needs them for the Commander to answer first. | The question waits in the Commander's queue, marked with the decision the Quartermaster suggests and when the Quartermaster will take it. If the Commander has not answered by then, it is settled like R3. |
| R5 | Small or medium to undo. | An agent decides alone and flags it: "this is my reading, yours to change". It is not attacked. |
| R6 | Mechanical and in scope, such as running checks, formatting or following a written rule. | An agent, with no flag needed. |

**Hard to undo** means that an agent alone could not put it back within about an hour, by a commit or a re-run, or that it has left the machine: it was published, sent, spent or deleted for good.

**The exception for pull requests.** Pushing a branch, opening a pull request and merging into the default branch of the project's own repository would otherwise count as leaving the machine. They are allowed without asking once a change has reached the proof mark. Releases, packages and deploys are not covered by the exception and remain R1.

The Quartermaster settles an R3 question, or an R4 question whose date has passed, only when it has run out of decided work, so that the Commander can still answer first. Except at R6, every decision an agent makes alone is recorded and called out to the Commander as theirs to change.

## Question priorities

A question's priority says how urgently it needs an answer, judged by what it blocks. It says nothing about who decides, which is the rank's job.

| Priority | Meaning |
| --- | --- |
| P1 | It blocks all work, so nothing else can proceed. |
| P2 | It blocks the current work, though other work can continue. |
| P3 | It is needed before upcoming work starts. |
| P4 | No work is waiting on it yet. |

When a question sits between two priorities, choose the higher one. Among open questions, the highest priority is settled first.

## Findings

Each reviewer rates its findings by what happens if the change merges as it is, not by how sure the reviewer is or how hard the fix would be.

| Severity | What it means |
| --- | --- |
| F1 | It loses data, opens a security hole, or does not do what was asked. |
| F2 | It is wrong in a case that will plausibly happen, it adds behavior with no test, it leaves documentation that the change makes untrue, or it adds behavior that is not described where the project describes such things. |
| F3 | It is a real but minor flaw, such as a mistake in a case that is unlikely to happen, or something small that a reader would stumble over. |
| F4 | It is polish, such as wording, naming or style. |

An open F1 or F2 finding stops a change from reaching the proof mark. F3 and F4 findings are fixed too, but they do not need another review.

## Backlog priorities

The backlog holds defects, which are things that do not work as intended, and gaps, which are things that are missing. A defect's or gap's priority reflects how important it is and how much it affects the project or its users.

| Priority | Impact |
| --- | --- |
| C1 | Critical: a security issue that is already public, data loss, or something broken with no workaround. |
| C2 | High: a key workflow or feature is badly impaired, and any workaround is costly. |
| C3 | Medium: limited impact, and a reasonable workaround exists. |
| C4 | Low: cosmetic issues or minor polish. |

When an item sits between two priorities, choose the higher one. A priority the Commander gives counts over the one the Quartermaster set, and a C1 item is reported to the Commander as soon as it is logged.

The four scales, rank, question priority, severity and backlog priority, are independent of each other. A C1 defect does not need the Commander's decision before it is fixed, unless the fix itself needs a decision of rank R1 or R2. A confirmed F1 finding does not become a C1 item by itself, and a P1 question says nothing about who settles it.

## The records

The records are the War Table's memory. Agents start fresh and sessions end, so everything that must last is written down in the project's `docs/` folder.

| Record | Where | Who writes it |
| --- | --- | --- |
| Decision registry: the decisions in force, one or two sentences each | `docs/DECISIONS.md` | The Quartermaster |
| Decision ledgers: every decision in full, with the Commander's own words | `docs/decisions/`, one file per day | The Quartermaster |
| Questions: the open questions, each with a rank and a priority | `docs/QUESTIONS.md`, with a file for each in `docs/questions/` | The Quartermaster |
| Backlog: open defects and gaps, each with a priority from C1 to C4 | `docs/BACKLOG.md`, with a file for each in `docs/backlog/` | The Quartermaster |
| Progress: what is in progress, what waits for the Commander, what is next and what is blocked | `docs/PROGRESS.md` | The Quartermaster |
| Design studies: the plan for one request whose work spans more than one pull request | `docs/study/` | A Scout, or the Quartermaster for a small topic |
| Design documents: how the system works | `docs/design/` | The Forgemaster, in the same commit as the code they describe |

The [docs index](../../docs/README.md) says what is where in `docs/`, and the [documentation rule](../rules/documentation.md), read together with the project's own documentation rule if it has one, sets how each record is written, with its file names, front matter and sections. Only the Quartermaster creates records, apart from the design studies and the design documents, and an agent that deals with the Commander directly is acting as the Quartermaster, whether or not it was started as one. Every record but a ledger holds only what is open or current, and the ledgers are never rewritten: an old entry changes only in its Status line, or where a link to a file that has since been deleted or moved is updated without changing what the entry says. When a session starts or resumes, and after its conversation is summarized, the Quartermaster rebuilds where things stand from these records. If the project already keeps something that clashes with them, such as a decision log in another form, the Quartermaster asks the Commander before it changes it.

## Starting work

The Commander starts the Quartermaster as the main session in the project, and chooses its model and effort when starting it:

```sh
claude --agent quartermaster
```

A person who wants every session in the project to be a Quartermaster can instead set `"agent": "quartermaster"` in the project's `.claude/settings.json`. That choice is the Commander's, so the installer never writes `.claude/settings.json` or any other settings file.

From there, the Commander brings a request and shapes it with the Quartermaster, which asks about what only the Commander can answer and finds out the rest from the project.

## What the installer put here

The War Table was put into this project by the `war-table` command, run from a clone of the War Table's repository. It wrote two kinds of files.

- **Owned files**, which the installer updates on every run: the agent files in `.claude/agents/`, the documentation rule `.claude/rules/documentation.md`, and this guide. The project does not edit them, because an update replaces them. The project keeps its own additions to the documentation rule in a rule file of its own in `.claude/rules/` whose name starts with `documentation-`, such as `.claude/rules/documentation-project.md`, which the installer never touches.
- **Seeds**, written once and the project's own from then on: the records under `docs/` that were missing, and, only when the project had no `CLAUDE.md`, `.claude/CLAUDE.md` or `AGENTS.md` at all, a root `CLAUDE.md` and an `AGENTS.md` that points to it.

Claude Code asks before an agent writes under `.claude/`, in its default and accept-edits permission modes, and an allow rule cannot approve that in advance, so expect a prompt when an agent edits a file there, such as the documentation rule, this guide, an agent file or the project's own documentation rule.

It also wrote its record, `.claude/war-table/installed.txt`, which names the version installed, lists each owned file with the hash of what was installed, and lists the seed paths it has handled. Commit the record with the rest. The installer trusts the record: it updates and deletes the files the record says it installed, when they still match. So review a change to the record as carefully as a change to code.

The installer never edits an existing `CLAUDE.md`, `AGENTS.md` or `README.md`, and never writes a settings file, a hook or a permission rule. When the project already had an entry point, it printed the lines to add to the file that holds the project's instructions. It never overwrites a file it did not install, or one edited since, unless the person running it says so on a terminal, and it reports every file it kept. If it kept the project's own `.claude/rules/documentation.md`, the install is incomplete until that file is replaced, because the agents and the records point to the War Table's rule.

## Updating

To update the War Table here, update the clone, usually with `git pull`, and run `war-table` again in this project. It overwrites each owned file that is unchanged since it was installed, keeps and reports each one that was edited, deletes an owned file that the new version no longer ships only when it is unchanged and git tracks it, keeping and reporting one that git does not track, and adds any seed that is new in that version. It never brings back a seed the project deleted. Run `war-table --dry-run` first to see what it would do. Review the changes with `git status` and commit them, record included. If the project's ignore rules cover `.claude/`, `git status` does not list those files, and `git status --ignored` does.

If the record is lost, the installer no longer knows which seeds it handled, so each seed the project deleted comes back once, on the next run.

If the project's git converts line endings when it checks files out, the installer refuses the record and would see every owned file as edited. Stop git converting the files under `.claude/`, usually with the line `.claude/** -text` in the project's `.gitattributes`. A `.gitattributes` file in a deeper folder takes precedence, so change the rule there if there is one. `git check-attr text eol -- .claude/war-table/installed.txt` shows the values in effect, not which file set them. Then check the files under `.claude/` out again, and run `war-table` again.

## Removing the War Table

There is no uninstall command, so the War Table is removed by hand. Delete each file listed on an `owned` line of `.claude/war-table/installed.txt`, then the record itself. When a folder on the way to a listed path is a link, look at where it leads first, and delete only a file that is the War Table's. Before deleting an owned file the project edited, keep what it needs. The seeds, the entry points and everything in `docs/` belong to the project, so leave them, or remove them as the project decides. The seeds and a seeded `CLAUDE.md` link to this guide and to `.claude/rules/documentation.md`, which the removal deletes, and so do the lines a project added to its own entry point at the installer's suggestion. A project that keeps them updates or removes those links, and the lines in its entry point that tell agents to read the two files.
