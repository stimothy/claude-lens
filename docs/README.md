# Documentation

This directory holds the project's documentation.
Humans and AI agents read it alike.

The design docs, the design studies and the decision ledgers each have their own index, while the question files and the backlog item files are indexed by [QUESTIONS.md](QUESTIONS.md) and [BACKLOG.md](BACKLOG.md).
Each doc has a single purpose.
How the docs are written is defined in [.claude/rules/documentation.md](../.claude/rules/documentation.md).
How the War Table works is explained in [the guide](../.claude/war-table/README.md).

## Contents

| Path | Purpose |
| --- | --- |
| [design/](design/README.md) | Design docs: what the project is and how it works. It has its own index. |
| [study/](study/README.md) | Design studies: work that spans more than one pull request gets one, written and merged before that work begins and removed in the last pull request of its series. It has its own index. |
| [PROGRESS.md](PROGRESS.md) | Where work stands right now: what is in progress, what waits on the Commander, what comes next and what is blocked. |
| [QUESTIONS.md](QUESTIONS.md) | The log of open questions that must be answered for current or upcoming work, each with a rank (who settles it) and a priority (how urgent it is). The details of each question live in [questions/](questions/). |
| [BACKLOG.md](BACKLOG.md) | The log of open defects and gaps. The details of each item live in [backlog/](backlog/). |
| [DECISIONS.md](DECISIONS.md) | The registry of standing decisions. The full record of each decision lives in the daily ledgers in [decisions/](decisions/README.md). |
