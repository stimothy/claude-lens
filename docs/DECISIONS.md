# Decisions

These are the standing decisions on the direction and functionality of claude-lens.
Each one holds until it is changed here.

## What belongs here

Record a decision when it shapes what claude-lens is, what it does, or how it
fundamentally works, and later work is expected to follow it.

Leave out:

- Routine choices, such as names, formatting, minor dependencies, and bug fixes.
- Repository process, which belongs in the [contributing guide](../CONTRIBUTING.md).
- Instructions for Claude, which belong in `CLAUDE.md` and `.claude/rules/`.

## Recording a decision

Add new decisions at the end, using the next number:

```markdown
### D<number>: <the decision in a few words>

Decided: YYYY-MM-DD

<What was decided, and what it means for claude-lens.>

Why: <the reason, including any serious alternative that was rejected>
```

Leave out `Why` if no reason was given. Do not guess one.

When a decision changes, update its entry and date. When it no longer applies, remove
it, and do not reuse its number. Git history keeps the earlier versions.

## Standing decisions

### D1: claude-lens is a monitoring system for Claude sessions

Decided: 2027-01-01

The purpose of claude-lens is to monitor Claude sessions.

### D2: claude-lens is open source

Decided: 2027-01-01

claude-lens is developed publicly on GitHub and released under the
[MIT License](../LICENSE).
