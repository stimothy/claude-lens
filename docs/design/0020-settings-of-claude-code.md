---
id: "0020"
title: Settings of Claude Code
description: "What the server reads of the user's settings file of Claude Code and what it never reads, how it works out the auto-compact window of each model from that, what the route for the settings answers, and what it cannot know."
createdAt: 2026-12-26T08:26:06Z
updatedAt: 2026-12-26T19:25:37Z
---

# Settings of Claude Code

Claude Code compacts a conversation when its context has grown to a certain size, the auto-compact window. The user can set that window in the settings file of Claude Code. The topic `claude-settings` in `packages/server/src/` reads what stands there, works out which window follows for each model, and tells it together with the size of the history under `GET /api/settings`. The [page for the settings](0024-page-for-the-settings.md) shows it.

What this document says of Claude Code comes from the pages [Model configuration](https://code.claude.com/docs/en/model-config.md), [Settings reference](https://code.claude.com/docs/en/settings-reference.md) and [Environment variables](https://code.claude.com/docs/en/env-vars.md) of its documentation, as they stood on 2026-12-26. Nothing of it was tried with Claude Code itself.

## What is read

The settings file can hold secrets, such as an API key among its environment variables. **The server therefore takes only the following from it, by name, and drops everything else before anything looks at it.** [D0123](../decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code) decides this, and nothing is added to the list without such a decision.

| Name in the file | What it sets | What is accepted |
| --- | --- | --- |
| `autoCompactEnabled` | Whether Claude Code compacts by itself | `true` or `false` |
| `autoCompactWindow` | The window for all models | A whole number from 100,000 up |
| `autoCompactWindow` of a model in `modelSettings` | The window for that model | A whole number from 100,000 up, or `"auto"` for the default |
| `CLAUDE_CODE_AUTO_COMPACT_WINDOW` in `env` | The window for all models | [A number as text](#numbers-in-a-variable) above zero, also plain digits with `k` or `M` at their end |
| `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` in `env` | At which percentage of the window to compact | A number as text from 1 to 100 |
| `DISABLE_AUTO_COMPACT` in `env` | Turns auto-compact off | `1`, `true`, `yes` or `on`, and `0`, `false`, `no` or `off` for the opposite, in any casing |
| `DISABLE_COMPACT` in `env` | Turns every compaction off | The same |
| `CLAUDE_CODE_DISABLE_1M_CONTEXT` in `env` | Keeps every model to 200,000 tokens of context | The same |
| `CLAUDE_CODE_MAX_CONTEXT_TOKENS` in `env` | The context window of a model that Claude Code does not know | A number as text above zero |

A value of any other form counts as not understood. It is counted and never told. What else follows depends on where it stands:

- **A wrong text in a variable** is passed over, and what comes next counts. The documentation says of `CLAUDE_CODE_AUTO_COMPACT_WINDOW` that Claude Code ignores a value that "isn't a usable size".
- **A wrong value in a setting** makes the whole file [doubtful](#a-doubtful-file). A variable that is no text belongs here too, because `env` has to map names to texts.

An empty text in a variable sets nothing and is not counted. It is how a user cancels a variable of the terminal: "To cancel a shell export, set the variable to `""`."

The file is `settings.json` in the folder `.claude` of the user's home folder, which the start-up code hands on. The server never reads a settings file of a project or of an administrator, and never looks at its own environment. It only reads the file and never changes it. It reads it anew at each request and remembers nothing of it.

`readAutoCompactFields` in [auto-compact-fields.ts](../../packages/server/src/claude-settings/auto-compact/auto-compact-fields.ts) is the one place that sees the text of the file. It hands on numbers, yes or no, and the IDs that the [catalog of models](0005-pricing.md#the-catalog) has. No error leaves it, because the error of the JSON parser quotes the text.

### Numbers in a variable

The documentation says that numeric variables "accept scientific notation and digit-separator spellings, except where a variable's row notes it takes plain digits only". None of the three rows notes that. It gives two examples, `2e3` and `64_000`, and no full rule, so the server accepts exactly these forms:

- plain digits, such as `200000`;
- digits with a single `_` between two of them, such as `200_000`;
- digits with an exponent, also with a decimal part before it, such as `2e5` and `2.5e5`.

The result has to be a whole number. A mix, such as `2_00k`, is not understood, and neither is a suffix in another casing than `k` and `M`.

### A doubtful file

Claude Code can refuse a whole settings file because of one value. The documentation says of "a value the schema rejects" that Claude Code shows a "Settings Error", and of a file with a value of the wrong type: "These settings did not load, so nothing in them is in effect". But it also says that "a rejected value makes Claude Code skip the file or the entry", and it does not say on which side a window below 100,000 or a wrong entry of `modelSettings` falls.

So nobody knows whether such a file is in effect. The server then answers `doubtful`, tells nothing that the file sets, and gives every window the source `notKnown`. It does the same for a file that begins with a byte order mark, which some editors write. The documentation calls the files "strict JSON" and says nothing of such a mark.

### The entry of a model

Claude Code writes an entry of `modelSettings` under the model's own name, such as `claude-opus-5-5`. The reader also finds the model when the name ends in a date or in `[1m]`, and when it is an alias such as `opus`. It takes an alias for the model that it stands for with the API of Claude. An alias can stand for another model with another provider, or after an update of Claude Code, so the short list of aliases in the code has to follow the documentation. When several entries belong to one model, the one under its own name counts, and otherwise the first one. The documentation does not say what Claude Code does then.

An entry that belongs to no model of the catalog is only counted, and only when it sets a window of the right form. Its name is never told, because it can be anything. The name that a cloud provider has for a model counts as unknown too.

### The file on the disk

The file is read through the port `SettingsFile`. Its adapter follows a link, because people keep such files elsewhere and link to them. It never waits for a named pipe, and it takes anything that is no file or is larger than 1 MB for unreadable.

## The window that applies

The following diagram shows how the server finds the window of one model. The first thing that is set decides.

```mermaid
flowchart TD
    off{"The server looks whether a setting or a variable turns auto-compact off"}
    off -->|"yes"| none["There is no window: off"]
    off -->|"no"| variable{"The server looks for CLAUDE_CODE_AUTO_COMPACT_WINDOW"}
    variable -->|"set"| raise["The server raises it to at least 100,000: variable"]
    variable -->|"not set"| model{"The server looks for the entry of the model"}
    model -->|"a number"| own["The server takes it: modelSetting"]
    model -->|"auto"| auto["The server takes the default: modelSetting"]
    model -->|"not set"| all{"The server looks for autoCompactWindow"}
    all -->|"set"| shared["The server takes it: setting"]
    all -->|"not set"| standard["The server takes the default: default"]
    raise --> cap["The server cuts it down to the context window of the model"]
    own --> cap
    auto --> cap
    shared --> cap
    standard --> cap
```

- **Off** is stronger than everything else. Each of `autoCompactEnabled`, `DISABLE_AUTO_COMPACT` and `DISABLE_COMPACT` turns auto-compact off, and none of them turns it on again when another has turned it off.
- **Above the context window.** A window that is set never passes the context window of the model. The answer then tells the context window, and says that the set one was cut (`adjustment`).
- **Below 100,000 tokens.** Claude Code takes 100,000 when the variable names less, and the answer says that it was raised. For the two settings, the documentation only says that they have to be at least that, so a smaller number there makes the file [doubtful](#a-doubtful-file).
- **The default** is the one of the catalog. A model for which it has none gets the source `notKnown`. This also holds for `"auto"`.
- **With a percentage,** the default is the whole context window. The documentation says so for the models that Claude Code runs with a million tokens of context by itself. For the others, the default is their context window anyway.
- **The context window** is the one of the catalog, with three exceptions. `CLAUDE_CODE_DISABLE_1M_CONTEXT` makes it 200,000 at most. And Claude Code uses only 200,000 tokens of Opus 4.6 and Sonnet 4.6, unless the ID of the model ends in `[1m]`. The file does not say how the user runs them, so the answer tells such a model twice, once for each ID. With extended context turned off, it tells it once. The third exception is the next point.
- **`CLAUDE_CODE_MAX_CONTEXT_TOKENS`** counts for a model that Claude Code knows only together with `DISABLE_COMPACT`. Its value is then the context window of every model of the catalog, and no window is told, because nothing is compacted. The documentation does not say what holds when extended context is turned off as well. 200,000 stays the most then, because sessions without auto-compact "stop at the 200K boundary".
- **The Mythos models** are not named in the documentation. Their context window here is that of the catalog, so it is the model's own, and nothing says that Claude Code uses all of it. A window above 200,000 is therefore not certain for them, and for a window of 200,000 or more it is not known either whether [the percentage applies](#when-the-percentage-applies). The answer shows these models by a default that is `null`.

## What the route answers

`GET /api/settings` always answers with the status 200 and the type `SettingsOverview` of `packages/contract`. It changes nothing, and no [event](0013-session-api.md#the-events) asks a page to ask for it again.

**The answer holds numbers, yes or no, words from fixed sets, and the IDs, names and days of the catalog.** It holds no path, no other text of the settings file, no name in it that the tool does not know, and no message of an error.

The part `autoCompact` has these fields:

| Field | What it says |
| --- | --- |
| `file` | `read`, `missing`, `unreadable`, `notJson`, `otherShape` when it is JSON but no object, or [`doubtful`](#a-doubtful-file) |
| `valuesNotUnderstood` | How many of the known names have a value that is not understood |
| `unknownModels` | For how many models that are not in the catalog the file sets a window |
| `turnedOffBy` | Which of the three switches turn auto-compact off. It is empty while auto-compact is on |
| `isExtendedContextOff` | Whether the variable for it is on |
| `percentageOfWindow` | The percentage, or `null` |
| `assumedContextWindowInTokens` | The context window for models that Claude Code does not know, or `null` |
| `models` | For each model its `id`, its `name`, whether it is told for the ID with the suffix `[1m]` (`hasSuffix`), its context window, the window that applies with its `source`, whether a set window was cut or raised to that (`adjustment`), the default with the day it was read, and [whether the percentage applies](#when-the-percentage-applies) (`percentageApplies`) |

The default of a model is told beside the window that applies, whatever the file says. When the file is missing, is no JSON or has another shape, Claude Code uses nothing of it, so the defaults apply. When it is unreadable or doubtful, nobody knows what holds, so the source of every window is `notKnown`. Of a doubtful file, `valuesNotUnderstood` is told too, and everything else is as if nothing were set.

The part `history` holds the size of the [database](0006-database-and-configuration.md#the-data-folder) and of the write-ahead log beside it, `history.db-wal`, in bytes. SQLite can keep there what was saved last, so it belongs to the history and nobody may delete it as a log. The page therefore shows the two sizes added up. The server asks the file system for them, through the port `HistoryFiles`, and opens neither the database nor `server.lock`. A write-ahead log that is not there has the size 0. A size that cannot be read is `null`.

### When the percentage applies

The percentage "applies only in sessions that compact before the model's context limit". The answer tells the percentage once, and says for each model whether it applies: `yes`, `no` or `notKnown`. It is `null` for every model while no percentage is set or auto-compact is off. By what the documentation says of the defaults, it is as follows. The first row that fits a model counts. Nothing says that Claude Code gives a model that the documentation does not name a million tokens by itself, so no row that says so means such a model. For now, these are the Mythos models:

| Model | Does the percentage apply |
| --- | --- |
| Opus 4.6 or Sonnet 4.6 without `[1m]`, whatever window is set | Yes |
| One that has a million tokens of context by itself, with extended context turned off, whatever window is set | Yes |
| One for which a window below its context window is set. For a model that the documentation does not name, the window has to be below 200,000 tokens too | Yes |
| Any other for which a window is set | Not known. The documentation says nothing of a window that is set as large as the context, and nothing says how much context Claude Code uses of a model that the documentation does not name |
| One that the documentation does not name, on its default | Not known, because its default is not known either |
| One that has a million tokens of context by itself, on its default | Not known. The percentage "makes the default window 1M", which is the context limit, and nothing says whether it then applies |
| Any other on its default, such as Haiku 4.5, or Opus 4.6 with `[1m]` | No |

A page must therefore not work out a moment from the percentage and the window alone. `whetherPercentageApplies` in [model-windows.ts](../../packages/server/src/claude-settings/auto-compact/model-windows.ts) holds this table and nothing else.

## What the route cannot know

The page that shows the answer therefore says that it holds by the user's own settings file only. The following can lead to another window, and the server sees none of them:

- **Other settings files.** Those of a project and of an administrator come before the user's own.
- **A flag.** `--autocompact` comes before the settings, but not before the variable. `--settings` hands Claude Code a file of its own.
- **The environment of a terminal.** A variable there comes before a setting. When `env` in the file sets the same variable, the one of the file counts in most sessions. When the Claude Desktop app or the runner of a self-hosted environment starts the session, "the launch environment it builds takes precedence instead".
- **A moved folder.** With `CLAUDE_CONFIG_DIR`, Claude Code reads another file.
- **A mistake elsewhere in the file.** Claude Code can use nothing of a file in which it refuses one value. The server looks only at the settings and variables that it takes, so it notices no mistake in another one and still answers `read`.
- **The version of Claude Code.** The defaults are those of the day beside them. Before version 2.1.334, for example, the default was 1,000,000 where it is 400,000 now, and older versions do not know every setting.
- **The session.** Some sessions compact later, such as one that is resumed with more than 400,000 tokens or that sends very long instructions. Cloud sessions can compact sooner, a subagent can have a smaller window, and a conversation that is left idle can be compacted below it.
- **The moment within the window.** Claude Code compacts somewhat before the window is full, at about 367,000 tokens for 400,000. The documentation gives no rule for this. The answer therefore tells [the percentage](#when-the-percentage-applies) and works out no moment from it.

## How it is tested

The unit tests go through each form of each value and each step of the order, and through each row of the table on the percentage with every way to set a window. Others put a secret in every place of a made-up file, send the request through the whole application, and fail when the secret is in the answer or an error is reported. The integration tests use real files and a real server with a temporary home folder. No test and no agent ever opens the real settings file.

Not tested are Windows and what Claude Code itself does with the same file.
