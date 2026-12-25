---
id: "G0024"
area: Checks
summary: "When the check of the built server is interrupted, its temporary home folder stays in the temporary folder of the system."
priority: C4
foundBy: Proofmaster
createdAt: 2026-12-25T07:24:06Z
---

# The check of the built server leaves its folder when it is interrupted

## Impact

A person or an agent who ends `npm run test:build` with Ctrl and C during its first part finds a folder of made-up data left in the temporary folder of the system. Nothing reads it again, and it holds nothing of a real session, so the harm is clutter only. The server of that check ends by itself.

## Details

The program `check-built-server.mjs` listens to no signal, so a signal ends it before it removes its temporary home folder. A reviewer interrupted it four times, and the folder stayed each time. The check of the built command beside it ends in order at a signal, as [Workspace and checks](../design/0004-workspace-and-checks.md) describes.

## Proposed fix

Have the check of the built server end in order at SIGINT, SIGTERM and SIGHUP, as the check of the built command does, with a test that interrupts it.
