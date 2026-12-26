---
id: "G0074"
area: Checks
summary: "A test that writes a transcript while its server runs and waits for it in real time passes on macOS, where the folders are watched, and fails on Linux, where only a sweep finds the file. No local check shows the mistake."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-26T21:38:56Z
---

# A run on macOS cannot show a test that waits for a watched folder

## Impact

The agents and the Commander work on macOS, and the hosted checks run on Linux. A test with this mistake passes every local run and every review, and fails only in the hosted check after the push. That cost one pull request a failed check and a round of fixing, and it can happen to any later test of a running server.

## Details

The server watches the folders of the transcripts where the system can do that for a whole tree, which macOS can, and it sweeps them every 30 seconds everywhere. On Linux it does not watch, by design. A test that writes a transcript while its server runs therefore sees the file at once on macOS and only at the next sweep on Linux. Such a test has to let the time of the server pass with `ServerClock`, which `CLAUDE.md` asks for, and never wait in real time.

The test of the change in which a branch names its original waited in real time and failed in the hosted check "Integration tests". Setting the platform in `start-server.ts` to an unwatched one for one local run made the same test fail at the same line, and no other of the 1,334 integration tests.

## Proposed fix

Let the servers that tests start read the transcripts as on an unwatched platform, whatever the system is, so that a test that waits in real time fails everywhere. That needs an option of the start-up code that only tests set, and the tests that are about watching keep the real behavior. A rule of the linter cannot see this mistake, and a written rule alone was already there.
