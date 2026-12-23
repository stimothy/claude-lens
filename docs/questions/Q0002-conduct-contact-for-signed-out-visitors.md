---
id: "Q0002"
area: Repository
question: "The code of conduct sends reports to the email address on the maintainer's GitHub profile, which a visitor who is not signed in cannot see. Does the code of conduct say so, change its contact, or stay as it is?"
rank: R1
priority: P3
raisedBy: Quartermaster
createdAt: 2026-12-23T00:52:17Z
---

# Conduct contact for signed-out visitors

## Context

D0003 has the code of conduct follow that of the Commander's project code-conventions, and the file here is an unchanged copy of it. Its enforcement section sends reports to the email address on the maintainer's GitHub profile. The Recruit that tried the first series found that GitHub shows that address only to visitors who are signed in, and nothing tells a reader to sign in. The gap is logged as [G0001](../backlog/G0001-conduct-contact-hidden-from-signed-out-visitors.md), and its fix waits on this question.

## Details

How people reach the maintainer, and which of the maintainer's addresses is shown where, is the Commander's alone to decide. Any fix also changes a file that D0003 keeps the same as in code-conventions, and that project has the same text, so the Commander may want the same change there. The fix for G0001 cannot start without the answer.

## Options

- **A. Say that the address shows only when signed in.** The enforcement section gets the words "(visible when you are signed in to GitHub)" after the profile link. This is the smallest change, and the file then differs from code-conventions by those words until that project changes too.
- **B. Send reports through the private report form.** The contact becomes GitHub's private report form, with a note to start the title with "Code of Conduct", as in the Commander's project claude-war-table. No email address is needed at all, but the form also asks a reader to sign in, and it is made for vulnerabilities.
- **C. Leave it as it is.** Almost everyone who takes part in a project on GitHub is signed in. The file stays an exact copy, and the gap is closed as one that will not be fixed.
