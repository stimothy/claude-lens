---
id: "G0050"
area: Checks
summary: "Under extreme load an integration test of the server that writes a history first can reach its limit of 5 seconds, so it can fail although the code is right."
priority: C4
foundBy: Forgemaster
createdAt: 2026-12-26T00:53:55Z
---

# An integration test can reach its time limit under extreme load

## Impact

Nothing of the kind was seen on GitHub or in an ordinary run. On a machine that is busy far beyond that, a test can fail although the code is right.

## Details

The 5 seconds are the default of Vitest, and no integration test sets another limit. In a trial on macOS, at background priority and with heavy work on the file system, 3 of 500 runs of one test in `packages/server/src/live-server.integration.test.ts` reached them. In two of the three, writing the history that the test needs took about 10 seconds alone. Without load it takes 8 milliseconds, and the whole test about 70. Starting the server never took more than 1.4 seconds.

The Quartermaster decided to change no limit for this, because a longer limit also notices a test that hangs later, and no slow run on GitHub justifies it.

On 2026-12-26 one test of `packages/server/src/ingestion/sections/copies/reading-order.integration.test.ts` reached the limit once, at a load average of 42 to 52, while several agents ran checks at the same time. It read a folder again for every stop. The change that met it made every stop a test of its own, which also holds for the tests that came with that change.

## Proposed fix

Do nothing until a test reaches the limit on GitHub or in an ordinary run. Then write the history faster first, such as by copying a prepared database, and raise a limit only if that is not enough.
