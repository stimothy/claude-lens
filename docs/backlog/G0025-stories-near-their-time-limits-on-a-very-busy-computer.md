---
id: "G0025"
area: Checks
summary: "On a very busy computer single stories run into the limit of 15 seconds for a whole test, and the longest wait of the story EveryMark comes close to its limit of one second."
priority: C4
foundBy: Raider
createdAt: 2026-12-25T09:20:15Z
---

# Stories come near their time limits on a very busy computer

## Impact

A run of the component tests can fail on a computer that does far more at the same time than the checks ever meet, without a mistake in the code. Nobody has seen it in the hosted checks or in a run by itself. A test that fails only sometimes is a failure in this project, so this is logged and not ignored.

## Details

Three reviewers ran all stories six to fourteen at a time beside busy programs, on a computer with 12 cores.

- **The limit of a whole test, 15 seconds:** at a load average of about 780 to 950, single stories ran into it in 3 of 28 runs on the branch that fixed the story `PlaceInView`, and in 3 of 12 runs on the default branch before that fix. The story `EveryMark` was among them twice, and one run lost seven stories in seven files. At a load average of about 150, none of 24 runs failed. The cause is not confirmed: the reviewer suspects that the browser stands still.
- **The limit of one wait, one second:** the longest wait of `EveryMark`, which draws 14 entries of the list, took 235 ms on a calm computer and up to 932 ms under load. It failed in none of 66 runs. Every entry of that story is a case that it checks.

[Web app](../design/0010-web-app.md) says that a story draws no more than it needs.

## Proposed fix

Split `EveryMark` into two stories, so that each draws half as much. For the limit of a whole test, find first what stands still at such a load, with the timing of one story in a run that fails, and decide then whether anything in the project can be changed or whether no test with a limit can hold there.
