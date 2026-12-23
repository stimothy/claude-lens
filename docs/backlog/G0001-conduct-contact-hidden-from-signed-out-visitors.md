---
id: "G0001"
area: Repository
summary: "The code of conduct sends reports to the email address on the maintainer's GitHub profile, but a visitor who is not signed in to GitHub does not see that address, and nothing says to sign in."
priority: C4
foundBy: Recruit
createdAt: 2026-12-23T00:52:17Z
---

# Conduct contact hidden from signed-out visitors

## Impact

Someone who wants to report a breach of the code of conduct and reads the repository without being signed in to GitHub follows the link to the maintainer's profile and finds no email address there. Signing in shows it, so the report is delayed and not prevented, and most people who take part in the project are signed in already.

## Details

The enforcement section of [CODE_OF_CONDUCT.md](../../CODE_OF_CONDUCT.md) says that reports go to the maintainer "through the email address on his GitHub profile". GitHub shows a profile's public email address only to signed-in visitors. The code of conduct does not say that, and neither does any other document in the repository. The Recruit found this when it tried the first series as someone with a complaint about another participant, and a fresh Assayer confirmed it.

## Proposed fix

The smallest fix adds the words "(visible when you are signed in to GitHub)" after the profile link. The file is an unchanged copy of the code of conduct of the Commander's project code-conventions, as D0003 decided, so any fix changes that decision and is the Commander's to choose. [Q0002](../questions/Q0002-conduct-contact-for-signed-out-visitors.md) puts the options to the Commander.
