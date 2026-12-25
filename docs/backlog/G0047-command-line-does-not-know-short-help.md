---
id: "G0047"
area: Product
summary: "The command does not understand -h and help, and does not say what is wrong with a port that is missing or negative."
priority: C4
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The command does not know the usual words for help

## Impact

Many people try `-h` or `help` first and are told that the command does not understand them. The usage follows each time, so nobody is stuck.

## Details

In a trial, the following happened:

| Typed | What the command said |
| --- | --- |
| `claude-lens -h` | `claude-lens does not understand "-h".`, then the usage, with the code 2 |
| `claude-lens help` | The same with `"help"` |
| `claude-lens start --port` and `start --port -1` | Only that it does not understand them, then the usage |
| `claude-lens start --port abc` and `start --port 70000` | The range of ports that is allowed |

`packages/cli/src/commands/command-line.ts` turns every error of `parseArgs` into the same sentence. [Command line](../design/0014-command-line.md#the-commands) lists the commands.

## Proposed fix

Take `-h` and the word `help` for `--help` in `command-line.ts`. When `--port` has no usable value, give the sentence about the range that exists already, if that takes no more than a few lines, and leave it otherwise. This can go into one change with the words of the command in [G0038](G0038-message-names-settings-but-no-file.md).
