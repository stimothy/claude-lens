---
id: "G0027"
area: Checks
summary: "No committed test opens the built page under its content security policy, so a version of Recharts that writes a style into the page would pass every check and show a broken chart."
priority: C3
foundBy: Forgemaster
createdAt: 2026-12-25T11:12:06Z
---

# No test opens the built page under its policy

## Impact

The server sends a content security policy that refuses a style written into the page. A chart library can write such a style, and the browser then drops it without an error that a test sees: the component tests run without the policy. An upgrade of Recharts, also one that Dependabot proposes, could therefore break the charts and pass every check.

## Details

The Forgemaster of the charts opened the built page under the policy by hand, in the headless browser of the project, and found no violation with Recharts 3.11.3. [Web app](../design/0010-web-app.md#what-the-policy-means-for-the-code) describes that trial, and says that an upgrade of Recharts repeats it by hand until a test exists. `CLAUDE.md` says the same.

## Proposed fix

In the change that tests the whole flow, open the page of a session in the built app and fail at an event `securitypolicyviolation`, with a control that must be reported so that the test cannot pass by seeing nothing. Then take the sentence about the trial by hand out of `CLAUDE.md` and the design document.
