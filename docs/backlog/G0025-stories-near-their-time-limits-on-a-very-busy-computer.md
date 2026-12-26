---
id: "G0025"
area: Checks
summary: "On a very busy computer single stories run into the limit of 15 seconds for a whole test."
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
- **The limit of one wait, one second,** is not near. The longest wait of `EveryMark` took up to 932 ms under load, but it is one piece of drawing, which also holds up the timer of the library, so it would pass with a limit below 25 ms. [D0118](../decisions/2026-12-26.md#d0118-the-stories-keep-the-limit-of-one-second-for-a-wait) has the trial that showed this.
- **A later trial** ran all stories six at a time beside 24 busy programs, with the limits raised to measure. The story `EverySet` took up to 27.4 seconds for its two widths together. With one run at a time beside 48 busy programs, the longest story took 7.0 seconds.

[Web app](../design/0018-stories-and-component-tests.md) says that a story draws no more than it needs.

## Proposed fix

Find first what stands still at such a load, with the timing of one story in a run that fails, and decide then whether anything in the project can be changed or whether no test with a limit can hold there.
