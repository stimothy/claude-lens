---
id: "G0039"
area: Architecture
summary: "Two time limits work only because they are longer than two others, and no test or code holds that, so a change of one of the shorter ones can break a stop or a start unnoticed."
priority: C4
foundBy: Assayer
createdAt: 2026-12-25T23:39:52Z
---

# Two time limits depend on two others, and nothing holds that

## Impact

Nothing is wrong today. If the server gets more time to stop, `claude-lens stop` can say that it did not stop in time, and end as a failure, while the server is still stopping in order. If open requests get more time, a start can be refused while another server is ending.

## Details

| The longer limit | The shorter one | Why it has to be longer |
| --- | --- | --- |
| 12 seconds, `packages/cli/src/commands/stop.ts:6` | 10 seconds, `packages/server/src/run-server.ts:9` | The command waits until the server has given up the stop itself |
| 3 seconds, `packages/server/src/database/server-lock.ts:9` | 2 seconds, `packages/server/src/start-server.ts:30` | A start waits for a server that is just ending |

[Command line](../design/0014-command-line.md#stopping) and [Database and configuration](../design/0006-database-and-configuration.md#one-server-at-a-time) describe both relations. A test holds each number alone. In the code, only a comment at the longer limit names the relation, so whoever changes the shorter one does not see it. The Assayer raised 10 to 20 seconds and 2 to 5, each with its own test, and all unit and integration tests passed.

## Proposed fix

Work out each longer limit from the shorter one. The server exports its longest stop as it exports `listensOn`, and `stop.ts` adds 2 seconds. `startServer` hands `ServerLock.take` a longest wait of its own limit plus 1 second, through the option `lockPatience` that exists already. This fits into one small change with [G0040](G0040-page-names-a-pause-of-the-server.md).
