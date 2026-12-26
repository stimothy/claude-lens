---
id: "Q0013"
area: Product
question: "How does the page of a session look and behave?"
rank: R1
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-25T06:22:15Z
---

# Look of the page of a session

## Context

Each entry of the list of sessions leads to a page that shows what is known of one session. How a page looks and feels is the Commander's alone to decide, and one point below touches security. The Forgemaster of that page drew three drafts and found the smaller choices. The look as a whole, with the themes, belongs to the second milestone, so these answers only have to carry the first series. The charts of the page are built since, and points 6 to 9 below are theirs.

## Details

Until the Commander has answered, the first option of each point below is built. Nothing waits for the answer, and each point is easy to change later. The wording of the page is built as the Forgemaster drafted it and is the Commander's to change as well. The pictures of the three drafts and of the page as it is built, at 1200 and at 320 pixels, are with the Quartermaster, who shows them with this question.

The page as it is built, at 1200 pixels, for a session with nothing in doubt. With doubts, the cost and the BITE say "at least", and one sentence for each reason stands between the facts and the tokens:

```text
Fix the flaky login test
All sessions
● Running
Project
/home/ada/work/shop
Session ID
3f9c2a71-0000-4000-8000-000000000001
Cost    BITE    Context at the   Started         Last active     From start to last   Models             API calls
$9.68   2.18M   last call        Dec 24, 2026,   Dec 24, 2026,   activity             Opus 5.6, Haiku    160
                112,485 tokens   10:05 AM        12:58 PM        2 hr 53 min          5.5
Agents
3

Tokens
Kind                                   All calls   Last call
Uncached input                            48,210          12
Written to the cache for 5 minutes             0           0
Written to the cache for 1 hour          612,044       2,301
Read from the cache                   14,803,512     110,172
Output                                   241,876       1,204
The last call is that of the main conversation. All but its output is the context.
```

## Options

The Commander has answered two points: point 1 stays as it is built, by [D0124](../decisions/2026-12-26.md#d0124-the-behavior-of-the-list-and-of-the-page-of-a-session-stays-as-it-is-built), and point 3, the name of the tab, by [D0125](../decisions/2026-12-26.md#d0125-the-tab-of-a-session-is-named-by-the-first-eight-characters-of-its-id). They stand below as they were asked. Point 7 moves to the study of the third milestone. Open are points 2, 4, 5, 6, 8 and 9, which the pick of a draft answers, in [Q0017](Q0017-which-draft-and-which-logo.md).

An answer can be as short as "1A, 2A, 3B".

1. **How long a session ran.** The request for the tool asks for it, in the words "session id, what project it ran in, how long it was running for". Question Q0012 first said in its point 7 that the page of a session knows when the session worked. It does not: the server tells only the start and the last activity.
   - **A. The time from the start to the last activity,** named so, pauses included. It says "3 days" for a session that was resumed on the third day.
   - **B. The time until now while the session runs.** It ticks, and grows while nothing happens.
   - **C. Only the time at work,** without long pauses. It is closest to the words of the request, and needs a rule for what a pause is and a change of the server.
2. **The page.**
   - **A. All facts in the grid of the list,** then the tokens.
   - **B. Four large figures first,** the other facts below.
   - **C. The facts at the side,** the rest beside them.
3. **The name of the tab in the browser.** A browser keeps the names of tabs in its history, and may copy that to the servers of its maker when the user has it synchronize. A title says what a session was about.
   - **A. The first eight characters of the session ID.** The title stands only in the page.
   - **B. The title.** It is easier to find among several tabs.
4. **The way back to the list.**
   - **A. A link "All sessions" below the heading.**
   - **B. Only the name of the tool in the header,** and "Back" of the browser.
5. **The tokens.**
   - **A. A table with every digit,** by kind, for all calls and for the last call. In a window narrower than 24rem, the kind stands on its own line above its two numbers, because a row with the kind and two long numbers does not fit a narrow window in every font.
   - **B. Short figures among the facts,** without the kinds of the last call.
6. **One chart or two.**
   - **A. Two charts below each other,** the BITE and the cost over the same time. For a session with one model they look nearly alike.
   - **B. One chart with two axes.** It is shorter, and the two lines can cover each other.
   - **C. One chart with a choice between the BITE and the cost.** It never shows both.
7. **Exact values under the pointer.**
   - **A. None yet.** The table below the charts has the amounts.
   - **B. A readout that follows the pointer.** It jumps to the nearest call, so in a pause it shows a time that was not pointed at.
8. **How a total that can have been higher is shown.**
   - **A. A dashed line,** "at least" above the chart and a sentence below it with each reason that holds.
   - **B. The same line as any other,** with "at least" and the sentence alone.
9. **The table beside the charts.**
   - **A. Folded, with at most 12 rows.** In a narrow window, a row has the time and the number of calls on one line and both totals below them.
   - **B. Folded, with every stretch that the server gives,** up to 500 rows.
   - **C. No table,** one sentence with the first and the last total.
