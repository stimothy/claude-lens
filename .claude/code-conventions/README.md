# Code conventions

This project follows the code conventions of [github.com/stimothy/code-conventions](https://github.com/stimothy/code-conventions), installed as Claude Code rule files by its `code-conventions` command. This guide is for the people and agents of the project: what was installed, how to update it, how to leave a subject out, how to depart from a convention, and how to remove it.

## What was installed

The command wrote these files, and it owns all of them:

- **The rule files** in `.claude/rules/code-conventions/`, one per convention, in a folder per subject such as `general/`. Each holds the text of its convention.
- **The pointer rule**, `.claude/rules/code-conventions/overview.md`, which tells an agent to read the conventions it has not seen before it writes or reviews code.
- **This guide**, `.claude/code-conventions/README.md`.
- **The install record**, `.claude/code-conventions/installed.txt`, which names the version installed and the subjects the project leaves out, and lists each file the command owns with the Git hash of what it installed.

Owned means that the command updates each of these files whenever it runs. So the project does not edit them: the command keeps an edited file and reports it on every run, and replaces it only when someone says so. Unlike the seeds of the Claude War Table's installer, which this command is modeled on, nothing here is written once and then left to the project.

## How the rules load

Claude Code loads the rule files by itself, so no line in `CLAUDE.md` or `AGENTS.md` is needed. A rule file without front matter loads in every session, such as the conventions on architecture and naming, and the pointer rule. A rule file with `paths` front matter loads only when Claude reads or edits a file that matches one of its globs, such as the conventions on how code is written inside a source file, or those for components and stylesheets. Such a rule can be absent, such as for an edit made by a shell command or for a file with no extension, which is why the pointer rule loads always. The [table of where each convention loads](https://github.com/stimothy/code-conventions/blob/master/docs/design/0005-rule-files.md#where-each-convention-loads) lists every rule of the newest version. For the version installed here, the rule file itself is what counts: one with no `paths` front matter loads always.

This folder, `.claude/code-conventions/`, is outside `.claude/rules/`, so this guide and the record load into no session.

## Commit the installed files

Commit everything the command wrote, the record included. A Git worktree or a fresh clone of the project has the rules only when they are committed, and the next update compares the files with the record. The command updates and deletes the files that the record says it installed, when they still match, so review a change to the record as carefully as a change to code.

## Updating

To update the conventions, update the clone of the code conventions, usually with `git pull`, and run the command again at the top of this project:

```sh
<clone>/bin/code-conventions --dry-run
<clone>/bin/code-conventions
```

`--dry-run` prints what the command would do and writes nothing. A run installs the version of the clone it runs from, and a clone checked out at a release tag installs that release. The command refuses a clone whose rule files are not what its generator would write, and changes nothing then.

On each run, the command decides for each file:

- A file that is unchanged since it was installed is overwritten with the new version.
- A file that is already identical to the new version is recorded, and left as it is.
- A file that was edited since it was installed, or one at an installed path that the command did not write, is kept and reported. On a terminal, the command asks whether to overwrite it, and without one, such as when an agent runs it, it keeps the file. A symbolic link or another special file there is never asked about: remove or replace it by hand.
- A file that the new version no longer ships is deleted only when it is unchanged and Git tracks it. Otherwise it is kept and reported.
- A file in the two folders that the command never installed and does not install, because the new version does not ship it or its subject is left out, is left as it is and reported. The one exception is a temporary path of the command's: it writes each file through the file's path with `.tmp` added, such as `naming.md.tmp`, and the record through `installed.txt.tmp`. Any file at exactly such a path, for the record or for a file the new version ships, even one of a subject left out, is taken for one that an interrupted run left behind and is removed without asking. So the project keeps no file of its own at such a path.

On a file system that ignores letter case, such as the default one of macOS, the command never takes a file or folder whose name differs only by case from one of its own for that one, such as `NAMING.md` for `naming.md` or `General/` for `general/`. It stops, changing nothing, and names what it found. Rename it back to the exact name, or move it, and run the command again.

Review the changes with `git status`, and commit them.

A subject that a newer version adds is installed by default. The plan announces it, says which of its rules load always and the globs the others load for, and prints the `--without` option that leaves it out.

If the conventions were copied into `.claude/rules/code-conventions/` by hand before the first run, the first run adopts each file that is identical to the version installed, keeps and reports each one that differs, and reports each extra file. The simplest way to start clean is to save any change made to that folder, delete the folder, and then run the command.

## Leaving a subject out

A project that has no use for a subject of the conventions leaves it out, such as `databases` in a project with no database:

```sh
<clone>/bin/code-conventions --without databases
```

The record keeps the choice, so later runs leave the subject out too. To bring it back, run the command with `--with databases`. Both options can be given more than once, and `--dry-run` shows what they would do. A first install lists each subject that can be left out, with how its rules load, so run it with `--dry-run` first to choose. It is best to leave a subject out on the first install, by giving `--without` to that run. On a later run, its files are deleted only if Git tracks them. When the install is not committed yet, the command keeps them and reports them as untracked. Commit the install and run the command again to delete them.

Leaving a subject out deletes its installed files on the same terms as a file a new version no longer ships: only when it is unchanged and Git tracks it. The pointer rule and this guide belong to no subject, so they are always installed. `general` cannot be left out.

Subjects can depend on each other. A project in TypeScript, for example, needs the conventions of a `javascript` subject too, so leave a subject out only when none of the project's code needs it.

The `without` lines that record the choice are new in the version of the command that added `--without`. A clone of an older version refuses a record that holds one, and its message says to update the clone. So once the project leaves a subject out, update it only from a clone at that version or later.

## Departing from a convention

Do not edit an installed rule file. To depart from a convention, write a rule file of the project's own outside `.claude/rules/code-conventions/`, such as `.claude/rules/code-conventions-local.md`, and name in it each convention it changes, with what the project does instead. The command never reads or touches such a file. An installed file that the project edited anyway is kept and reported on every run, until it matches the installed version again or someone says to overwrite it.

## Line endings

If the project's Git converts line endings when it checks files out, the installed files arrive with a carriage return at the end of every line, so the command refuses the record and would see every installed file as edited. Stop Git converting the files under `.claude/`, usually with the line `.claude/** -text` in the project's `.gitattributes`. A `.gitattributes` file in a deeper folder takes precedence, so change the rule there if there is one. `git check-attr text eol -- .claude/code-conventions/installed.txt` shows the values in effect. Then commit, or save outside the two folders, any change made in `.claude/rules/code-conventions/` or `.claude/code-conventions/` that should be kept, because the next step discards it. Check those two folders out again with `git rm -r -q --cached -- .claude/rules/code-conventions .claude/code-conventions && git checkout HEAD -- .claude/rules/code-conventions .claude/code-conventions`, which leaves the project's other files alone, and run the command again.

## Markdown lint

The installed files keep each paragraph on one line, so a Markdown linter with default settings reports them, such as for line length. Leave both installed folders, `.claude/rules/code-conventions/` and `.claude/code-conventions/`, out of the project's Markdown lint, because the next update would replace any fix made there, or keep the fixed file and report it as edited.

## Removing the conventions

There is no command to remove the conventions, so they are removed by hand. Delete both folders the command owns, `.claude/rules/code-conventions/` and `.claude/code-conventions/`, and commit the change. Before that, move out anything the project put into them that it wants to keep. A rule file of the project's own beside the folder, such as `.claude/rules/code-conventions-local.md`, is the project's, so update it or remove it as the project decides.
