---
id: "G0017"
area: Product
summary: "A session that runs in a container or as another user shows as not running, because its process cannot be seen."
priority: C4
foundBy: Proofmaster
createdAt: 2026-12-24T23:03:09Z
---

# A session in another place shows as not running

## Impact

Whether a session runs is told from a marker file and from asking the system whether the process of its number is alive. A session inside a container has a process number of the container, and a session of another user answers "not permitted". Both show as not running although they run, and their figures still grow on the page.

## Details

The attack on the decisions of the session API found it. The marker file has a field that hints at the place of the process, which the server does not read. [Session API](../design/0013-session-api.md#whether-a-session-runs) lists what the running state cannot tell.

## Proposed fix

When such sessions matter, read the field of the marker that names the place of the process, and show a session whose process cannot be asked about as `unknown` and not as `notRunning`.
