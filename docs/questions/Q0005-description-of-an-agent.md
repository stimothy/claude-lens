---
id: "Q0005"
area: Product
question: "Does the history keep the short description that Claude writes for each agent it starts?"
rank: R1
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-24T10:59:26Z
---

# The description of an agent

## Context

D0015 has the history keep all figures of a session and, of its text, only the initial prompt, the titles and the recaps. When Claude starts an agent, it writes a few words that say what the agent is for, and Claude Code stores them with the agent. The change that reads agents from the transcripts found them. They are text of a session that D0015 does not name, so the reader hands none of it on and nothing is built for it.

## Details

Without the description an agent is known in the history by its type and its ID alone. A session with hundreds of agents of one type then shows hundreds of rows that cannot be told apart by what they did. Claude Code deletes a transcript after 30 days, and what the tool has not stored by then is lost: an answer after the tool has begun to keep a history fills in only the agents whose transcripts still exist. A description is short, but Claude writes it freely, so it can name a file, a customer or anything else that the session was about. The answer changes a decision of the Commander on what text is kept, so it is the Commander's alone. The change that first saves facts needs it before it starts.

## Options

- **A. Keep it, like a title.** The history stores the description of each agent, and the web app can label agents with it. It is the same kind of text as a title: short, written by Claude, and about the work. The Quartermaster suggests this option, because the views of agents are hard to read without it and titles are already kept.
- **B. Keep nothing.** D0015 stays as it is. Agents are told apart by type, time and figures alone.
- **C. Keep it only while the transcript exists.** The web app reads the description from the transcript when it shows a session, and the history never stores it. Agents older than 30 days lose their labels, and the server has to open transcripts to show a page.
