---
id: "G0026"
area: Product
summary: "When the built files cannot be read, `claude-lens status` and `claude-lens open` show that error and no longer say that the server runs."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-25T09:20:15Z
---

# The commands status and open read the build before they speak

## Impact

A person who asks for the status while the project is being built, or with a build that is damaged, can get only an error about a file and not the address and the process ID of the server that runs. The exit code is right, and `claude-lens start` already names the running server first.

## Details

Both commands work out whether the server runs another build than the one on the disk, which reads the built files, before they write anything. An error while reading them ends the command. This takes an error at that very moment, so it is rare. [Command line](../design/0014-command-line.md) describes the commands.

## Proposed fix

Have both commands say what they know of the running server first, and read the build on the disk after that, as `start` does, with a test for each.
