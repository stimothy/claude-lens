---
id: "0002"
title: Markdown linting
description: "How the repository's Markdown is linted, what is left out and why, how local and CI runs give the same result, and how the linter is kept up to date."
createdAt: 2026-12-22T23:27:42Z
updatedAt: 2026-12-26T18:04:43Z
---

# Markdown linting

The repository's Markdown is checked with [markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2), so that the files it covers follow the same formatting rules. The same check runs on a contributor's computer and in continuous integration (CI).

## What is linted

The linter covers the files in the repository whose names end in `.md` or `.markdown`, in lower case, including those in dot directories such as `.github/`. A new file with such a name is covered without any setup, unless it is in one of the three groups that are left out:

- Files that Git ignores, such as `node_modules/` and the working copies in `.claude/worktrees/`, are not part of the repository.
- The War Table's own files, which are `.claude/agents/`, `.claude/war-table/` and `.claude/rules/documentation.md`, belong to its installer. An update replaces them, so a fix made here would be lost.
- The code conventions' files, which are `.claude/code-conventions/` and `.claude/rules/code-conventions/`, belong to the installer of the code conventions, and are left out for the same reason.

The files of both installers are excluded by path, not by leaving out all of `.claude/`. The project's own files elsewhere in `.claude/`, such as a rule file it adds directly to `.claude/rules/`, are therefore linted. The folders named above are each skipped as a whole, so a file that the project itself adds to one of them, such as an agent file in `.claude/agents/`, is not linted.

## Rules

The linter's default rules apply. A rule is changed only where the [documentation rules](../../.claude/rules/documentation.md) or the fixed form of a file calls for it. [.markdownlint-cli2.jsonc](../../.markdownlint-cli2.jsonc) holds these changes, each with its reason in a comment, together with the list of what is linted.

## Links to files

The linter does not look at whether a link leads anywhere. The test [doc-links.test.mjs](../../doc-links.test.mjs), one of the unit tests, does so for links to files: every relative link in the Markdown files at the root, in `docs/` and in `.github/` has to lead to a file or a folder that is there. It leaves out the decisions, the questions, the backlog and the progress, because a link there can wait for the change that brings these records up to date.

It sees a link or a picture in the text, and each definition for references, such as `[guide]: guide.md`, whether or not something uses it. The target may stand in angle brackets. It does not check these:

- the part of a link after a `#`;
- an address on the internet;
- a reference without a definition, which Markdown shows as plain text;
- a link written in HTML, such as `<a href="guide.md">`.

**The test never hides a real link to leave out an example.** An example in a block or a span of code is no link, so the test leaves it out, also in a list, in a quote and over several lines of a paragraph. It reads Markdown only roughly, though, in [doc-links.test-helper.mjs](../../doc-links.test-helper.mjs). Where it cannot tell what is code, it takes everything for text, and fails for an example whose target is not there. Whoever meets this writes the example in a simpler way. It happens in these places:

- after a block of code that never ends, or whose beginning or end is not clear, up to the end of the document or the quote;
- in the same way after HTML at the beginning of a line, other than a comment on one line, and after a quote with a line of text right below it;
- in a paragraph with a tag or a comment outside of code;
- in a list, a table or another piece that is no plain paragraph, when one of its lines or cells has a backtick without a second one;
- in code that is marked by its indentation alone.

## One version and one configuration

`package.json` names an exact version of the linter, and `package-lock.json` fixes the version of everything it needs. Local and CI runs both install from the lock file with `npm ci` and run the `lint:md` script. The script passes no arguments, because the configuration file holds every setting. A file that passes locally therefore passes in CI as well.

The [lint workflow](../../.github/workflows/lint.yml) runs on every pull request, in a job named `Markdown lint`. The job is a required check: it must pass on a branch that contains the latest `master` before the pull request can merge. The repository's ruleset requires it by that name, so the name never changes. The job has no path filter, because a workflow that a path filter leaves out never reports its check, and a pull request that lacks a required check cannot be merged.

The workflow does not run on `master` itself. Every change reaches `master` through a pull request, and the check has already passed there on the same content, so a second run would tell nothing new.

[Contributing](../../CONTRIBUTING.md#checking-a-change) explains how to run the linter.

## Updates

The linter has an exact version, and the workflow names each GitHub action by the full SHA of a commit, with its version in a comment. Neither changes by itself. [Dependabot](../../.github/dependabot.yml) looks for newer versions every week and opens pull requests that move these versions and SHAs. For the npm packages and for the actions, it groups minor and patch updates into one pull request each, while every major update comes in a pull request of its own. These pull requests must pass the same `Markdown lint` check as any other.
