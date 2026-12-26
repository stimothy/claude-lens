---
id: "Q0027"
area: Product
question: "Which prompt does a session show as its initial prompt after the user has rewound the conversation to its first prompt and sent another one?"
rank: R4
priority: P3
raisedBy: Recruit
createdAt: 2026-12-26T13:17:58Z
---

# Initial prompt after a rewind to the first prompt

## Context

The Commander asked for the initial prompt of a session to be shown. No page shows it yet: the roadmap brings it with the third milestone. The trial of a first-time user at the end of the series on copies and rewinds met what the history stores for it after a rewind. The question waits in the Commander's queue. Unanswered, the Quartermaster settles it when the study of the third milestone is written, with the decision suggested below.

## Details

The history stores the text of one prompt for each session, the initial one, which is the prompt of turn 1. When the user rewinds a conversation to its first prompt and sends another one, the history goes on counting: the new prompt starts turn 2, and the initial prompt stays the one that was rewound away. [Session store](../design/0009-session-store.md) says so. A page would then show a prompt that the conversation no longer begins with.

The text of the later prompt is not stored today. For a session of this kind it is lost once Claude Code deletes the transcript, whatever is decided later. A change that stores it needs a migration, which is possible again since the copy before a migration is built.

A rewind to a later prompt does not touch the initial prompt, so the question is only about a rewind to the first one.

## Options

- **A. The first prompt that was ever sent,** as today. It is the simplest and matches the words "the first prompt of each session" in the README. The page can show a prompt that the conversation no longer begins with.
- **B. The prompt that the conversation begins with now.** After a rewind to the first prompt, the prompt that took its place becomes the initial prompt. It is what the user sees in Claude Code when they resume the session. It needs a migration and a new reading, and it cannot be mended for a session whose transcript is gone. The Quartermaster suggests this option.
- **C. Both.** The page shows the prompt that the conversation begins with now and says that an earlier one was rewound away, with its text. It tells the most and stores two texts for such a session.
