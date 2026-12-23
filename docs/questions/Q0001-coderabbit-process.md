---
id: "Q0001"
area: Checks
question: "CodeRabbit reviews this repository's pull requests. Does the project take over the CodeRabbit process, and the script that waits for a pull request, from the Commander's other projects?"
rank: R4
priority: P3
raisedBy: Quartermaster
createdAt: 2026-12-22T23:36:29Z
---

# CodeRabbit process

## Context

D0003 says that the repository follows the setup of the Commander's projects code-conventions and claude-war-table. Both hold a process for CodeRabbit, a service that reviews pull requests, and a script that waits for a pull request's checks and reviews. When the Quartermaster applied D0003, it left both out, as D0005 records, because nothing showed that CodeRabbit was in use here.

The first pull request showed that it is: CodeRabbit commented on it as soon as it was opened. The ruleset requires every review conversation to be resolved before a merge, so a thread that CodeRabbit opens blocks the merge until it is resolved. The project's instructions do not yet say how an agent deals with CodeRabbit's reviews, so every pull request after the first one needs this answer.

## Details

The Commander decides whether the project's instructions take over the CodeRabbit process of code-conventions: when to wait for its review, how to validate and answer its comments, who resolves its threads, how many rounds a thread gets, and when to ask it to approve. That process runs every wait through `scripts/wait-for-pr.sh`, so taking it over as it stands also adds that script and its tests to this project, in a pull request of its own that goes through review. The contributing guide of code-conventions also tells contributors that CodeRabbit reviews their pull requests, which the guide here does not say yet.

The first pull request added a case that the process of code-conventions does not cover. CodeRabbit commented on files that the installers own, agreed that the points belong to the upstream projects, and still left its threads open and its request for changes standing. The Commander had the Quartermaster resolve those threads and ask CodeRabbit to approve, for that pull request only, as D0006 records. The answer to this question should say what an agent does when that happens again, and whether CodeRabbit is told to skip the installer-owned files, which its configuration file can do with a path filter.

The Quartermaster suggests option A. It takes the question when the first pull request has merged and no decided work is left, and settles it then as the chain of command says for a question of this rank, unless the Commander has answered first.

Until the question is settled, the Quartermaster follows the process of code-conventions by hand: it waits for CodeRabbit's review after marking the pull request ready, validates each comment, has the valid ones fixed and answers every thread. It resolves no thread of CodeRabbit's and asks for no approval without the Commander's word.

## Options

- **A. Take over the process and the script.** The instructions get the CodeRabbit process of code-conventions and the merge gate gets its condition that CodeRabbit is not requesting changes. The script and its tests are added and described in a design doc. The project then works like the Commander's other two, at the cost of a shell script to maintain here as well.
- **B. Take over the process without the script.** The instructions get the process, and the Quartermaster waits with commands of its own. Nothing is added to maintain, but each wait is written anew, and the instructions differ from those of the other projects.
- **C. Take over nothing.** The Quartermaster treats CodeRabbit's comments as information to weigh, case by case. This keeps the instructions short, but nothing says who may resolve a thread that blocks a merge.
