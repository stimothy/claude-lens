---
id: "Q0034"
area: Security
question: "How much of the initial prompt of a session does the server hand out to its page: the whole prompt, or only its start?"
rank: R1
priority: P3
raisedBy: Scout
createdAt: 2026-12-26T19:07:10Z
---

# How much of the initial prompt the server hands out

## Context

Today no route shows a text of a session other than its title ([D0089](../decisions/2026-12-24.md#d0089-the-answers-about-a-session-show-its-title-and-the-folder-of-its-project-and-no-other-text)). The request asks for the initial prompt and the recaps, and change 6 of [A session in depth](../study/S0004-a-session-in-depth.md) brings a route for them. A prompt can hold a secret that somebody pasted, so how much leaves the server is a matter of security and the Commander's alone.

## Details

Every program on this computer can ask the server ([D0016](../decisions/2026-12-24.md#d0016-the-local-server-answers-only-its-own-pages)), as it can already read the transcripts of the same user. Another user of the computer cannot read those transcripts, but can ask the server. The texts come only from a route of their own, never with an event or another answer, and nothing of them reaches a log. Real initial prompts were 14 to 5,291 characters long. The recaps are given whole in both cases.

## Options

- **A. The whole prompt,** up to 50,000 characters, on the page of its session. It is what the request asks for. The Scout and the Quartermaster suggest this option.
- **B. Only its first 500 characters.** Most prompts still tell what the session is about, and what was pasted further down stays inside.
