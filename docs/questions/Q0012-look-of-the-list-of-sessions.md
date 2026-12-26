---
id: "Q0012"
area: Product
question: "How does the list of sessions look and behave?"
rank: R1
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-24T21:28:39Z
---

# Look of the list of sessions

## Context

The start page of the web app lists the sessions. How a page looks and feels is the Commander's alone to decide. The Forgemaster of that page drew three drafts of the list and found nine smaller choices of the same kind. The review of the list added one, and the change that keeps the list up to date by itself seven more. The trial of a first-time user added one, on what the two main figures mean. The look as a whole, with the themes, belongs to the second milestone, so these answers only have to carry the first series.

## Details

Until the Commander has answered, the first option of each point below is built, as the plainest that the present frame carries. Nothing waits for the answer, and each point is easy to change later. The wording of the notices on the page, such as what it says when claude-lens has stopped, is built as the Forgemaster drafted it and is the Commander's to change as well. The pictures of the three drafts, at 1200 and at 320 pixels, are with the Quartermaster, who shows them with this question.

Draft A of point 1 at 1200 pixels, for one session:

```text
Fix the flaky login test   ● Running
/home/ada/work/shop
Cost     BITE    Models                 Started                  Last active
$12.48   2.5M    Opus 5.6, Haiku 5.5    Dec 24, 2026, 10:05 AM   Dec 24, 2026, 12:05 PM
```

At 320 pixels the same named figures stand two beside each other. A figure that is a lower bound reads "at least $4.21", with a line below that says why.

## Options

The Commander has answered the points on behavior: points 2, 3, 7, 8, 9, 10, 11, 14, 17 and 18 stay as they are built, by [D0124](../decisions/2026-12-26.md#d0124-the-behavior-of-the-list-and-of-the-page-of-a-session-stays-as-it-is-built). They stand below as they were asked. Open are points 1, 4, 5, 6, 12, 13, 15, 16 and 19, which the pick of a draft answers, in [Q0017](Q0017-which-draft-and-which-logo.md).

An answer can be as short as "1A, 2A, 3B".

1. **The list.**
   - **A. Named figures in a grid.** Each session is a block: the title as a link, the project below it, and each figure under its name. It needs no break point between wide and narrow. The Quartermaster suggests it as the plainest.
   - **B. A table when wide, stacked when narrow.** Columns are easiest to compare across sessions. It needs a break point and more work for screen readers.
   - **C. One running line of figures for each session.** It is the shortest and the hardest to compare.
2. **More sessions than one page holds.**
   - **A. Pages of 50, with "Older sessions" and "Newest sessions".** A reload and the back button keep the place, and a live update costs one request.
   - **B. A list that grows with "Show more".** It reads on without a jump, and every live update then asks for all its parts again.
3. **The order while sessions work.** The list has the last active session first, so two sessions at work can swap places every second.
   - **A. The order is always the true one.**
   - **B. Places are kept while the pointer or the keyboard focus is in the list.**
4. **Times.**
   - **A. Date and time,** as in "Dec 24, 2026, 10:05 AM", in the browser's language and time zone.
   - **B. Time ago,** as in "3 minutes ago", which ticks while the page is open.
5. **BITE.**
   - **A. Short,** as in "2.5M".
   - **B. Every digit,** as in "2,512,340".
6. **The project.**
   - **A. The full path of its folder.**
   - **B. Only the last folder,** where two projects of the same name look alike.
7. **How long a session ran.** The request for the tool asks for it, in the words "session id, what project it ran in, how long it was running for".
   - **A. Only the start and the last activity** in the list. The time between them would say "3 days" for a session that was resumed on the third day, so the figure waits for the page of a session, where question [Q0013](Q0013-look-of-the-page-of-a-session.md) asks what it should mean. The server tells only the start and the last activity, not when a session worked.
   - **B. Also the time between the two** in the list.
8. **Before the stop button stops the server.**
   - **A. It asks first,** in a dialog.
   - **B. It stops at once.**
9. **After a stop.**
   - **A. The page keeps its last figures** under a notice that claude-lens has stopped.
   - **B. The page shows only the notice.**
10. **The session ID.** The same words of the request ask for it.
    - **A. Only on the page of a session,** and in the list for a session without a title, which shows the first eight characters of its ID.
    - **B. In the list for every session.**
11. **"Try again" while it asks.** After a failure of the server the page offers a button "Try again". The review of the list found that it gives no sign that it was pressed.
    - **A. The button stays as it is,** and the notice goes when the answer has come.
    - **B. The button says that the page is asking,** and cannot be pressed until the answer has come.
12. **Where the stop button stands.**
    - **A. In the header of every page,** beside the theme.
    - **B. In the footer.**
    - **C. On the page of the settings,** once there is one.
13. **The notice of a page that gets no updates.**
    - **A. A box with a thin border** above the heading of every page.
    - **B. A line in the header.**
    - **C. A colored strip** over the full width.
14. **Open pages after claude-lens has stopped.**
    - **A. They go on by themselves** when it is started again, because one page keeps trying to reach it every few seconds.
    - **B. They stay as they are** until a button "Connect again" is pressed.
15. **The state of the reading.**
    - **A. Above the list, and only when there is something to say:** one sentence, and one line with a count for each kind of problem, which unfolds.
    - **B. A small mark in the header** of every page.
    - **C. Always shown,** also as "Up to date".
16. **A session of which rows are missing.**
    - **A. "At least" before its figures,** and a sentence below them.
    - **B. A short word beside the title.**
    - **C. A symbol with an explanation.**
17. **A list that changes while it is looked at.**
    - **A. It changes at once,** without a sign.
    - **B. What changed is highlighted** for a moment.
    - **C. A line such as "3 new sessions"** has to be pressed first.
18. **Whether a session runs, while the page is cut off.**
    - **A. Each session says "Not known whether it runs".**
    - **B. The mark is left out** without a word.
19. **What BITE and the cost are.** The same line stands on the page of a session.
    - **A. One line that unfolds,** "What BITE and Cost mean", with a sentence on each.
    - **B. Two sentences that always show,** below the figures.
    - **C. A page of its own,** which the names of the figures lead to.
