---
id: "G0052"
area: Build
summary: "When a package fails to build, the build goes on with the others and can end with a line of success, so only lines far above the end say that it failed."
priority: C3
foundBy: Proofmaster
createdAt: 2026-12-26T01:33:51Z
---

# A failed build can end with a line of success

## Impact

Somebody who builds the tool and looks at the end of the output can take a failed build for a good one. The command then refuses to start, with "not built, or its build was cut short", and the reason stands about 200 lines above the end of the build's output.

## Details

`npm run build` builds every package, and goes on with the others when one fails. The web app is built last, so its line `✓ built` ends the output also when the server or the command line has failed. npm prints its lines beginning with `npm error` right after the package that failed, and nothing at the end shows the exit code of the whole build.

The build itself does what [Workspace and checks](../design/0004-workspace-and-checks.md) describes: it ends with the code 1 and saves no build. Only a closing word that it failed is missing. In a trial, the server, the command line and the web app were broken in turn. Every failed run had lines beginning with `npm error`, and a good run had none. `README.md` tells a newcomer to look for these lines.

This was tried on macOS with one version of npm only.

## Proposed fix

Have `build.mjs` say in one last line that the build has failed, in the branch that ends with the code 1, with a test in `build.test.mjs`. In a trial such a line came last in the output. `README.md` can then say to look at the last line.
