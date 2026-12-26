---
id: "G0038"
area: Product
summary: "When the port is taken, the message sends the user to the settings of claude-lens, and neither it nor the help nor the README says which file that is."
priority: C3
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The message about a taken port does not say where the settings are

## Impact

Whoever has another program on the port 25367 cannot follow half of the advice. The option `--port` works, but has to be given at every start.

## Details

The message comes from `packages/server/src/http-server/port-taken-error.ts`. The following is what it said in a trial with a port that was taken:

```text
Another program already uses the port 57535. Choose another one with --port, or in the settings of claude-lens, such as {"port": 25368}.
```

The help says of `--port <port>`: "Listen on this port this time, whatever the settings say; 0 takes any free port". Its text stands in `packages/cli/src/commands/run-command.ts`. `README.md` does not mention settings. Only [Database and configuration](../design/0006-database-and-configuration.md#the-settings) says where the file is. The advice itself is right: a port in `.claude-lens/settings.json` in the home folder worked at once.

## Proposed fix

Name the file in the message: `or in the file settings.json in the folder .claude-lens of your home folder, such as {"port": 25368}`. These words are fixed, so the error need not be given a path. Name the file in the help of `--port` too, and in one sentence of `README.md` after the one about `--port 4000`. The words of the command can go into one change with [G0047](G0047-command-line-does-not-know-short-help.md), and the sentence for `README.md` with [G0037](G0037-readme-does-not-say-what-is-kept-or-how-to-remove-it.md), [G0045](G0045-readme-shows-no-way-without-npm-link.md) and [G0048](G0048-warnings-of-the-build-are-not-explained.md).
