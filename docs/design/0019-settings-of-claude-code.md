---
id: "0019"
title: Settings of Claude Code
description: "What the server reads of the user's settings file of Claude Code and what it never reads, how it works out the auto-compact window of each model from that, what the route for the settings answers, and what it cannot know."
createdAt: 2026-12-26T08:26:06Z
updatedAt: 2026-12-26T08:26:06Z
---

# Settings of Claude Code

Claude Code compacts a conversation when its context has grown to a certain size, the auto-compact window. The user can set that window in the settings file of Claude Code. The topic `claude-settings` in `packages/server/src/` reads what stands there, works out which window follows for each model, and tells it together with the size of the history under `GET /api/settings`. No page asks for it yet.

What this document says of Claude Code comes from the pages [Model configuration](https://code.claude.com/docs/en/model-config.md), [Settings reference](https://code.claude.com/docs/en/settings-reference.md) and [Environment variables](https://code.claude.com/docs/en/env-vars.md) of its documentation, as they stood on 2026-12-26. Nothing of it was tried with Claude Code itself.

## What is read

The settings file can hold secrets, such as an API key among its environment variables. **The server therefore takes only the following from it, by name, and drops everything else before anything looks at it.** [D0123](../decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code) decides this, and nothing is added to the list without such a decision.

| Name in the file | What it sets | What is accepted |
| --- | --- | --- |
| `autoCompactEnabled` | Whether Claude Code compacts by itself | `true` or `false` |
| `autoCompactWindow` | The window for all models | A whole number from 100,000 up |
| `autoCompactWindow` of a model in `modelSettings` | The window for that model | A whole number from 100,000 up, or `"auto"` for the default |
| `CLAUDE_CODE_AUTO_COMPACT_WINDOW` in `env` | The window for all models | A whole number above zero as text, also with `k` or `M` at its end |
| `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` in `env` | At which percentage of the window to compact | A whole number from 1 to 100 as text |
| `DISABLE_AUTO_COMPACT` in `env` | Turns auto-compact off | `1`, `true`, `yes` or `on`, and `0`, `false`, `no` or `off` for the opposite, in any casing |
| `DISABLE_COMPACT` in `env` | Turns every compaction off | The same |
| `CLAUDE_CODE_DISABLE_1M_CONTEXT` in `env` | Keeps every model to 200,000 tokens of context | The same |
| `CLAUDE_CODE_MAX_CONTEXT_TOKENS` in `env` | The context window of a model that Claude Code does not know | A whole number above zero as text |

A value of any other form counts as not understood. It is left out as if it were not there, and only counted.

The file is `settings.json` in the folder `.claude` of the user's home folder, which the start-up code hands on. The server never reads a settings file of a project or of an administrator, and never looks at its own environment. It only reads the file and never changes it. It reads it anew at each request and remembers nothing of it.

`readAutoCompactFields` in [auto-compact-fields.ts](../../packages/server/src/claude-settings/auto-compact/auto-compact-fields.ts) is the one place that sees the text of the file. It hands on numbers, yes or no, and the IDs that the [catalog of models](0005-pricing.md#the-catalog) has. No error leaves it, because the error of the JSON parser quotes the text.

### The entry of a model

Claude Code writes an entry of `modelSettings` under the model's own name, such as `claude-opus-5-5`. The reader also finds the model when the name ends in a date or in `[1m]`, and when it is an alias such as `opus`. It takes an alias for the model that it stands for with the API of Claude. An alias can stand for another model with another provider, or after an update of Claude Code, so the short list of aliases in the code has to follow the documentation. When several entries belong to one model, the one under its own name counts, and otherwise the first one. The documentation does not say what Claude Code does then.

An entry that belongs to no model of the catalog is only counted, and only when it sets a window. Its name is never told, because it can be anything. The name that a cloud provider has for a model counts as unknown too.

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
- **Below 100,000 tokens.** Claude Code takes 100,000 when the variable names less. For the two settings, the documentation only says that they have to be at least that, so a smaller number there counts as not understood.
- **The default** is the one of the catalog. A model for which it has none gets the source `notKnown`. This also holds for `"auto"`.
- **With a percentage,** the default is the whole context window. The documentation says so for the models that Claude Code runs with a million tokens of context by itself. For the others, the default is their context window anyway.
- **The context window** is the one of the catalog, with two exceptions. `CLAUDE_CODE_DISABLE_1M_CONTEXT` makes it 200,000 at most. And Claude Code uses only 200,000 tokens of Opus 4.6 and Sonnet 4.6, unless the ID of the model ends in `[1m]`. The file does not say how the user runs them, so the answer tells such a model twice, once for each ID. With extended context turned off, it tells it once.
- **`CLAUDE_CODE_MAX_CONTEXT_TOKENS`** changes nothing about the models of the catalog. For a model that Claude Code knows, it counts only together with `DISABLE_COMPACT`, and then nothing is compacted at all.

## What the route answers

`GET /api/settings` always answers with the status 200 and the type `SettingsOverview` of `packages/contract`. It changes nothing, and no [event](0013-session-api.md#the-events) asks a page to ask for it again.

**The answer holds numbers, yes or no, words from fixed sets, and the IDs, names and days of the catalog.** It holds no path, no other text of the settings file, no name in it that the tool does not know, and no message of an error.

The part `autoCompact` has these fields:

| Field | What it says |
| --- | --- |
| `file` | `read`, `missing`, `unreadable`, `notJson`, or `otherShape` when it is JSON but no object |
| `valuesNotUnderstood` | How many of the known names have a value that is not understood |
| `unknownModels` | For how many models that are not in the catalog the file sets a window |
| `turnedOffBy` | Which of the three switches turn auto-compact off. It is empty while auto-compact is on |
| `isExtendedContextOff` | Whether the variable for it is on |
| `percentageOfWindow` | The percentage, or `null` |
| `assumedContextWindowInTokens` | The context window for models that Claude Code does not know, or `null` |
| `models` | For each model its `id`, its `name`, whether it is told for the ID with the suffix `[1m]` (`hasSuffix`), its context window, the window that applies with its `source`, and the default with the day it was read |

The default of a model is told beside the window that applies, whatever the file says. When the file is missing, is no JSON or has another shape, Claude Code uses nothing of it, so the defaults apply. When it is unreadable, nobody knows what it sets, so the source of every window is `notKnown`.

The part `history` holds the size of the [database](0006-database-and-configuration.md#the-data-folder) and of the log beside it in bytes. The server asks the file system for them, through the port `HistoryFiles`, and opens neither the database nor `server.lock`. A log that is not there has the size 0. A size that cannot be read is `null`.

## What the route cannot know

A page that shows the answer has to say that it holds by the user's own settings file only. The following can lead to another window, and the server sees none of them:

- **Other settings files.** Those of a project and of an administrator come before the user's own.
- **A flag.** `--autocompact` comes before the settings, but not before the variable. `--settings` hands Claude Code a file of its own.
- **The environment of a terminal.** A variable there comes before a setting. When `env` in the file sets the same variable, the one of the file counts.
- **A moved folder.** With `CLAUDE_CONFIG_DIR`, Claude Code reads another file.
- **A mistake elsewhere in the file.** Claude Code can use nothing of a file in which it refuses one value. The server does not look at the other values, so it does not notice. When `valuesNotUnderstood` is above 0, the same can be true.
- **The version of Claude Code.** The defaults are those of the day beside them. Before version 2.1.334, for example, the default was 1,000,000 where it is 400,000 now, and older versions do not know every setting.
- **The session.** Some sessions compact later, such as one that is resumed with more than 400,000 tokens or that sends very long instructions. Cloud sessions can compact sooner, a subagent can have a smaller window, and a conversation that is left idle can be compacted below it.
- **The moment within the window.** Claude Code compacts somewhat before the window is full, at about 367,000 tokens for 400,000. The documentation gives no rule for this, and it leaves open how a percentage counts when the window is the whole context window. The answer therefore tells the percentage and works out no moment from it.

## How it is tested

The unit tests go through each form of each value and each step of the order. Others put a secret in every place of a made-up file, send the request through the whole application, and fail when the secret is in the answer or an error is reported. The integration tests use real files and a real server with a temporary home folder. No test and no agent ever opens the real settings file.

Not tested are Windows and what Claude Code itself does with the same file.
