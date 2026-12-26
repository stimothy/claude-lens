---
id: "S0004"
title: A session in depth
description: "How the third milestone shows one session call by call: charts that share one window over time, calls or turns, a table of the calls, the compactions with what each saved, the API errors, the background requests, the initial prompt and the recaps."
createdAt: 2026-12-26T19:00:33Z
updatedAt: 2026-12-26T19:05:04Z
---

# A session in depth

## Request

The Commander, who leads the project, asked for the whole tool in one request. The first two milestones of the [roadmap](../design/0017-roadmap.md#3-a-session-in-depth) are built. The third shows everything about one session. These are the Commander's words on it:

<!-- markdownlint-disable -->
> A breakdown of the cost of each api call, for example how many input/output/cache/etc tokens each call had. When the session was compacted, how much you saved by compacting (since you pay for your context window over every api call as you repay the cache cost).
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> We should be able to visualize the data with graphs and charts that represent the data over time/apicall/turns. Those data charts should have zoomable functionality and a zoom in one should zoom all of them, and should have a slider rail for panning the zoom window left/right or growing/shrinking the zoom window, with the ability to reset the zoom.
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> It should also show things like initial prompt and the recap written by claude. I would like to not only see how much cost/context grows over time but also see how much each api call cost itself, so one looks like a growing chart where the other can look more like small peaks as each api lands new tokens each call.
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> It should be able to show data in the graphs etc with short as well as long running sessios, especially when I have claude-war-party where they will be long running claude agents that spawn tons and tons of sub agents and sub sub agents.
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> It should be able to handle things such as api errors, etc when claude has them.
<!-- markdownlint-restore -->

**The goal:** a person opens one session and understands where its context, its tokens and its money went, call by call, on a wide screen and in a window 320 pixels wide.

The milestone is done when these are true:

- The page draws the context, the BITE, the cost and the tokens by kind, as they grew and for each call, over time, API calls or turns.
- A zoom in one chart zooms all of them, down to single calls. A rail moves and resizes the window, and a button resets it. All of this works with a mouse, a finger and the keyboard.
- A table lists the calls of the window. The compactions say what each saved, or why that is not known.
- The API errors, the background requests, the initial prompt and the recaps are on the page.
- A session of 50,000 calls stays usable.

These later decisions bind the work: the BITE and the cost never share a chart ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)), every page works at 320 pixels ([D0069](../decisions/2026-12-24.md#d0069-every-page-of-the-web-app-works-in-a-window-320-pixels-wide)), the header and the footer stay in view ([D0134](../decisions/2026-12-26.md#d0134-the-header-and-the-footer-stay-in-view-while-a-page-scrolls)), and what the list and the page do today stays ([D0124](../decisions/2026-12-26.md#d0124-the-behavior-of-the-list-and-of-the-page-of-a-session-stays-as-it-is-built)).

## Current state

### What the project has

**The history** already [keeps](../design/0009-session-store.md#the-tables) the calls with their tokens, the turns, the compactions, the recaps, the API errors, the initial prompt and Claude Code's own cost totals. No migration is needed to show most of them. The tables `compaction`, `recap` and `api_error` have [no index for the rows of one agent](../design/0009-session-store.md#querying).

**The server** has [three routes](../design/0013-session-api.md#the-routes) for sessions. The series takes `from`, `to` and `points`, but knows only the axis of time. Its buckets hold the BITE and the cost, each as a sum, as the highest single call and as the running total. They hold no tokens and no context. Every request for a series goes through all calls from the start of the session, in slices that come agent by agent and not in the order of time. That takes about 0.6 seconds for 50,000 calls. An event of a running session starts two such passes ([G0028](../backlog/G0028-a-watched-session-is-gone-through-at-every-event.md)).

**The page** shows [the facts, two charts and the tokens](../design/0016-session-pages.md#the-page-of-a-session). The charts draw the BITE and the cost so far over the whole session, with a folded table of the same figures. With both charts the page fits a window of 1200 by 900 pixels, with 10 to 55 pixels to spare. A story holds that.

**The topic `charts`** [draws totals over time](../design/0010-web-app.md#charts) and nothing else. It alone knows Recharts. There is no zoom and no value under the pointer.

**The web app** [keeps every answer until the page is closed](../design/0010-web-app.md#when-a-page-asks). One series takes up to 150 KB.

**No route shows a text of a session but its title.** [D0089](../decisions/2026-12-24.md#d0089-the-answers-about-a-session-show-its-title-and-the-folder-of-its-project-and-no-other-text) says that the initial prompt and the recaps are asked for and come with the page of a session.

**The picked draft** drew a picture that looks ahead to this milestone. It exists only on the branch `drafts/look`, and [below](#what-the-draft-gives) is what the milestone takes from it.

### What real transcripts say

The transcripts of this computer were read for the form of their rows, as [D0010](../decisions/2026-12-24.md#d0010-agents-may-read-the-commanders-claude-data) allows. Only names of types and fields, counts and sizes were taken. They are 747 files of Claude Code 2.1.351 to 2.1.358, 16 of them transcripts of a main conversation.

| Looked at | Found | What follows |
| --- | --- | --- |
| API errors | **None.** No row has `isApiErrorMessage`, none has the model `<synthetic>`, and no `system` row is about an error. Of 20,438 requests, 11 have no answer | The shape stays [an assumption](../design/0007-transcripts.md#failed-calls) that nothing here can confirm or refute |
| Compactions | 89, of which 46 in a main conversation and 43 in agents. 77 were automatic and 12 by hand. Each has a call before and after it, with the same model | What each saved on the later calls can always be worked out |
| Requests of compactions | **None is in a transcript.** Every request names the main conversation or a type of agent as its source | What a compaction itself cost is never known from the calls |
| Claude Code's figures of a compaction | "Before" fits the last call, at most 5% above its prompt and its output together. "After" is only 28 to 55% of the prompt of the next call, because it leaves out the system prompt and the tools | The drop has to come from the calls and not from the row |
| Recaps | 64, all in main conversations, of 177 to 390 characters | They fit on a page as they are |
| Initial prompts | 14 to 5,291 characters, and none begins with a tag | They need folding |
| Claude Code's cost total | 34 rows in 14 of the 16 main conversations. After 29 of them, no message follows in the file. The rows have no time | The background requests are known as of a moment that the history does not store, and not at all before a session first ends |
| Requests outside the list | For most models that only agents used, the totals match the calls. A few models with hardly any listed call hold up to 1.3 million input tokens. For the model of the main conversation the total holds 5 to 68% more tokens read from the cache, of which its compactions and recaps explain only a part | The difference is real, and cannot tell what one compaction cost |
| Calls of agents | 14,530 with a known launch. **54% were answered in a later turn of the main conversation** than the one that started the agent, up to 65 turns later | The axis of turns needs a rule for them |
| Calls of the main conversation | For all 5,896, the time gives the same turn as the place in the file | Turns can be told by time alone |
| The largest session | 11,249 calls, 383 agents, 690 turns, 24 compactions in the main conversation, 62 hours | The assumed size of tens of thousands of calls is near |
| Titles | 15 of 16 main conversations have one. The one without has no call | Untitled sessions are rare, but look alike |
| Fields | `preCompactNoAgentMessagedLast` in 14 compactions | The reader does not know it yet |

The branch of a session was seen once, without a total, so whether the total of a branch counts the copied calls is not known.

### What the work makes untrue

| Document | What changes in it |
| --- | --- |
| [Transcripts](../design/0007-transcripts.md) | The fields of a compaction, the size of a summary |
| [Session store](../design/0009-session-store.md) and [Ingestion](../design/0011-ingestion.md) | New columns and indexes, the initial prompt, the time of a total. The first is at 290 lines, so it is split |
| [Session API](../design/0013-session-api.md) | The axes, new routes, how figures are worked out, what an answer shows of a session, the costs, and the rule on requests in flight. It is split |
| [Web app](../design/0010-web-app.md#charts) | The whole section on charts, which moves to a document of its own |
| [Live updates](../design/0015-live-updates.md#what-a-page-asks-for) and [Session pages](../design/0016-session-pages.md) | What an event asks for, and nearly all of the page of a session |
| [Roadmap](../design/0017-roadmap.md) and [Architecture](../design/0001-architecture.md) | What is built |
| `CLAUDE.md` | "No route shows a text of a session other than its title", and which documents to read first |

## Approach

### One ledger for each session

The server gets one place that knows the calls of a session in order: a **ledger**. It holds a few numbers for each call: its time, its agent, its tokens by kind, its BITE and its cost, its doubts and its web searches. It is made in slices as today, and priced once. The figures of the session, every series, the table of the calls and the compactions are all worked out from it.

- **Why.** The axes of calls and turns need the calls of all agents in one order, which no index of the history gives. A zoom asks often, and a pass over all calls for each request would make it slow. A ledger is quick to cut into buckets.
- **What it costs.** About 100 bytes for each call by calculation, so 5 MB for 50,000 calls. The server remembers ledgers of at most 500,000 calls together, those that were asked for last. A larger session gets one that is used once and let go, so it is as slow as today.
- **When something is saved.** The counter of [today](../design/0013-session-api.md#how-the-figures-are-worked-out) stays and guards the ledger too. The ledger keeps its calls by conversation, so only the conversations that a section names are read again. A row that goes over from the unknown agent changes two of them. An event then costs one short pass in place of two full ones, which closes G0028.

A calculation in SQL was set aside, because the price of a call is TypeScript, and because sorting a session for each slice reads it anew each time. An index over the session and the time would need a new column in the largest table.

### Three axes and one window

Every call gets a place on three axes, and all three keep the order of time:

| Axis | Place of a call |
| --- | --- |
| Time | When it was answered |
| Calls | Its number among all calls of the session, those of the agents included, from 1 on |
| Turns | The turn of the main conversation that ran when it was answered, and within it a share by its order among the calls of that turn |

Because the order is the same, a window on one axis is a window on the others. A person can zoom on the calls and then switch to time without losing the place. The share within a turn lets a zoom go below one turn, down to single calls.

**The turns are numbered by their rank**, as [Session store](../design/0009-session-store.md#turns) asks, so a rewind leaves no gap. Calls from before the first turn stand before number 1.

**A call of an agent belongs to the turn that ran at its time**, whichever turn started the agent. [D0057](../decisions/2026-12-24.md#d0057-a-turn-is-claude-codes-own-turn-and-a-queued-message-starts-none) left this open, and question 11 asks it. The other rule would put more than half of the agents' calls before calls that came earlier, so a running total would no longer be one.

**The page holds the window** as an axis, a start and an end. An end that is left open follows a running session. A window with a set end stays where it is, and the rail shows that the session has grown. The window is not in the address, so loading the page anew shows the whole session.

### What the series answers

`GET /api/sessions/:id/series` gets the parameter `axis` with `time`, `calls` or `turns`, and `from` and `to` in the unit of the axis. Without `axis` it is the time. The answer says the window on all three axes. Each bucket says where it begins, its first call, its first turn and its number of calls, and holds:

- the BITE and the cost, as today: sum, highest single call and running total;
- the tokens by kind as a sum, and the BITE by kind as a sum, as a running total and for the one call with the highest BITE;
- the context of the main conversation at its last call in the bucket, and the highest one;
- the calls without a price, those in doubt, and the web searches.

The answer also says whether the session is incomplete. The charts then need nothing from the answer for the session, which closes [G0030](../backlog/G0030-doubts-that-the-charts-do-not-see-before-the-session-answers.md) and removes the rule that [keeps two answers in step](../design/0016-session-pages.md#two-answers-in-step).

A bucket that holds one call is that call. With 500 buckets, a zoom to 500 calls shows single ones. Nothing else is needed to get "down to single calls". By calculation, an answer of 500 stretches grows from 150 KB to about 400 KB. It never leaves the computer, and change 3 measures it.

### The charts

The page draws three charts below each other over one window. Questions 1 and 2 ask for the Commander's word on them:

- **The context** of the main conversation at each call, with [the auto-compact window](#the-line-of-the-auto-compact-window) as a line. Agents have contexts of their own, which belong to the fifth milestone.
- **The BITE by kind of token**, as five areas on top of each other. Their upper edge is the BITE as a whole, so no fourth chart has to repeat it.
- **The cost**, alone.

**One switch, "So far" and "Each call"**, changes the BITE and the cost between growth and peaks. The context looks the same in both, because it is a level and no sum. In "Each call", a stretch of many calls shows its highest one, so no peak is lost, and the readout says of how many calls it is the highest.

**The kinds are told apart by more than color.** The areas always lie in the same order, and the key beside the chart, or below it in a narrow window, lists them in this order. The dashed line for "at least" lies on the upper edge.

**The labels of time stand at round moments:** midnights when the window covers days, and full hours or minutes below that. The labels of one axis have the same number of digits. This closes B0010 and changes the rule that labels stand at equal distances.

**The folded table "The same as a table" stays** and follows the window, because each chart is one image for a screen reader. It gains the columns that the charts gain.

### Zoom, rail and value under the pointer

These are components of the project in the topic `charts`. The library draws only what stands inside one chart, so [it can still be replaced](../design/0010-web-app.md#charts). No new package is needed. The brush and the tooltip of Recharts were set aside for this reason: each knows only its own chart, and the brush has no way to tell a finer window from a cut-out one.

- **The rail** stands below the charts, over an overview of the whole session that is drawn from a second series of 200 stretches. It has two ends and the part between them. Each is a slider for a screen reader and the keyboard: the arrow keys move it by a step, "Page Up" and "Page Down" by a tenth, "Home" and "End" to the edges.
- **Buttons** zoom in and out, move the window and reset it. WCAG 2.2 asks for a way without dragging, and they are that way.
- **In a chart**, dragging over a stretch zooms into it. Question 3 asks for the rest. A finger that moves up or down still scrolls the page.
- **The value under the pointer** is one line of text above the charts and a thin line through all of them. The text has a place of its own, so it covers nothing and moves nothing. It names the time, the call and the turn with the figures of every chart. The arrow keys move it once the charts have the focus. Without a pointer, the line says the figures at the end of the window.

**While a person drags**, the charts draw what they have, stretched to the new window, and the page asks the server only once the window has rested for 200 milliseconds. Each window is an answer of its own, so the rule that a page asks [one series at a time](../design/0013-session-api.md#what-a-page-has-to-keep-to) becomes "one for each window that is shown". The answers of windows that are no longer shown are let go after a minute. Otherwise an hour of zooming would keep hundreds of answers.

### A window of 320 pixels

The charts keep their height and take the whole width. Below 30rem of its own width the page asks for 200 stretches in place of 500, because the drawing has fewer pixels than that. The key and the readout stand on lines of their own. The rail keeps both ends at least 24 pixels wide, and next to each other when the window is short. The buttons are icons with names. The table of the calls becomes blocks, as [the list of sessions](../design/0016-session-pages.md#the-list-of-sessions) does.

### Very long sessions

| Part | What keeps it quick |
| --- | --- |
| Charts | At most 500 stretches whatever the length, from the ledger |
| Table of the calls | Parts of 50 calls from the server, never all calls |
| Compactions, errors, recaps | At most 100 of each in an answer, the newest first, with their number |
| Drawing | Today two charts of 500 points take 17 to 35 milliseconds. Change 9 measures three with stacked areas, and draws fewer stretches while a person drags if they take more than 50 |

Change 16 tries the built tool with a made-up session of 50,000 calls and 1,000 agents and writes the figures down. The targets are a second for the first answer, and a tenth of a second for each zoom after it.

### The table of the calls

`GET /api/sessions/:id/calls` gives 50 calls of the window, in order, with a number to go on from. A row says the number of the call, its time, its turn, who made it, the model, the five kinds of token, the context, the BITE and the cost. "Who made it" is "Main" or the type of the agent, such as `proofmaster`, which has passed [the guard for names](../design/0007-transcripts.md#what-leaves-a-row). The description of an agent stays unshown, as D0089 says. The table follows the window of the charts, so a zoom to a peak lists the calls behind it.

A list that draws only the rows in view was set aside. It needs a package or much code, and neither the search of the browser nor a screen reader finds what is not drawn.

### The compactions and what each saved

[D0133](../decisions/2026-12-26.md#d0133-what-a-compaction-saved-is-its-net-saving) sets the rule: the net saving. `GET /api/sessions/:id/compactions` answers with the parts of it, and with the place of each compaction on the three axes. For each one, in the main conversation and in agents alike:

1. **The drop** is the prompt of the last call before it less the prompt of the first call after it, in the same conversation.
2. **Saved on later calls** is the drop, times the ratio of a cache read, for each call up to the next compaction. The cost follows with the price of each call.
3. **The new cache** is what the first call after it wrote to the cache, with the ratio of that write. The transcript has it.
4. **The request of the compaction** is [in no transcript](#what-real-transcripts-say), and Claude Code's total cannot tell it apart.

So the net saving that D0133 asks for is **never fully known**, for any compaction that was seen. What can be said was tried on the 89 real ones, with the usual ratios:

- When the unknown request is estimated as reading the whole conversation from the cache and writing a summary of the length that the transcript shows, it is about 5% of what was saved on later calls in the middle case, and 16% or less in nine of ten.
- With the most that it can reasonably have cost, 72 of 89 still saved something for sure, 2 did not, and for 15 it depends on the request.
- The middle compaction had paid for itself after 9 calls, and had 56 calls after it.

The page therefore shows every part in its own column, and question 8 asks how the sum of them is shown. The suggestion is an estimate that is named as one, "about", with the estimated part said beside it. The length of the summary has to be stored for this, as a size without its text.

**When it cannot be worked out**, the page says why and shows no figure: when no call has come after the compaction yet, when a call has no price, or when the row of a call before or after it is missing. Tokens before and after are shown in any case. A saving below zero is shown as it is.

Two things make the figure lower than the truth and are said in the document: a cache that ran out would have been written again at the full size, and Haiku 5.5 costs more when a prompt is large, which the compaction may have avoided.

### The API errors

Nothing about them could be checked, because no real row exists here. The reader and the store stay as they are: they follow public reports and keep the time, the name of the error and the request. `GET /api/sessions/:id/errors` gives them with their places on the three axes, and the page shows a list with the time, the turn, who met it and the name in plain words, such as "Overloaded", or the bare name when it is not known. A mark stands in the charts at each. When there is none, the page says "None seen", and the document says on what the shape rests.

**Requests without an answer are left out.** They can have failed, been stopped or be running, and finding them needs two indexes that took 190 MB in a trial. Eleven of 20,438 do not justify that.

Question 6 asks the Commander for one throwaway session that meets an error, which would settle the shape in minutes.

### The background requests

[D0029](../decisions/2026-12-24.md#d0029-background-requests-are-a-line-of-their-own) asks for the difference between Claude Code's total and the listed calls. Three things have to be right:

- **The moment.** A total holds only what came before it. When the session is resumed, the calls after it make the difference too small, or less than zero. The reader therefore stores the latest time of a row above the total, and only calls up to that moment are taken from it. The progress of a file has to keep that time, because a file can be cut at any line.
- **What it says.** The facts get a line "Background requests" with a cost and a BITE, "as of" that moment. While there is no total, it says that Claude Code writes one when a session ends. A total that Claude Code itself calls incomplete makes it "at least". A web search is in Claude Code's total and not in the tool's cost, so the sentence names the searches when there were any.
- **Where it is missing.** A branch shows no such line until somebody has seen whether its total counts the copied calls. A difference below zero shows as unknown. Older totals without a moment count as unknown too, once their transcript is gone.

The charts leave these requests out, because no moment of theirs is known.

### The texts

The initial prompt and the recaps are the first texts of a session, besides its title, that leave the server.

- **Stored** is what is stored today: one prompt and all recaps. By the suggested answer to [Q0027](../questions/Q0027-initial-prompt-after-a-rewind-to-the-first-prompt.md), the initial prompt becomes that of the last turn that Claude Code numbered 1. This needs the ID of its row beside the text, a new reading, and works only while the transcript exists. If the answer is to keep the first prompt that was ever sent, both fall away. If it is both prompts, a second text is stored, which needs a change of [D0015](../decisions/2026-12-24.md#d0015-the-history-keeps-figures-and-a-few-named-texts).
- **A route of its own**, `GET /api/sessions/:id/texts`, gives them. No other answer does, so they do not travel with each event, and the test that refuses texts elsewhere stays strict. A prompt is given up to 50,000 characters, and says so when it was longer. Question 5 asks whether the whole prompt should leave the server.
- **The page shows them as plain text.** React writes a text as text and never as HTML. No Markdown is read, no address becomes a link, and nothing is loaded. Line breaks stay, a long word breaks, and the text is set apart so that its writing direction cannot turn the page around it. The content security policy stays as it is.
- **The prompt is folded** after six lines. The recaps stand newest first with their times, five of them until unfolded.
- **Nothing reaches a log.** An error is logged [in its closed form](../design/0012-http-server.md#what-is-logged-of-an-error), and the check of an answer in the web app must not quote what it refuses. A test sends a marked text through every failure of the route and looks for it. The name of the tab stays the start of the ID.

### The line of the auto-compact window

[`GET /api/settings`](../design/0020-settings-of-claude-code.md#the-window-that-applies) already tells the window of each model by today's settings. The context chart draws that of the model of the last call in the window, with its name and "by today's settings". Question 9 asks whether an old session gets it.

- No line is drawn when auto-compact is off, when the window is not known, or when a model has two windows and nothing tells which one ran. A sentence says so.
- The context of a small session would be flat below a line at 400,000 tokens. When the highest context is below half of the window, the page writes the window above the chart and does not draw it.
- Claude Code compacts [somewhat before the window is full](../design/0020-settings-of-claude-code.md#what-the-route-cannot-know), at about 367,000 tokens for 400,000. The text beside the line says so. With [a percentage](../design/0020-settings-of-claude-code.md#when-the-percentage-applies) it can be much earlier, which the text also says, and no moment is worked out.

### A branch says that it is one

The answer for a session gets the ID of the session that it was branched from, which the history has. The page says "Branched from" with a link, and that only its own calls count here. When the history does not have the other session, the ID stands there without a link. An origin that names the session itself comes from a compaction and is left out. This closes [G0065](../backlog/G0065-a-branch-does-not-say-that-it-is-one.md).

### What the draft gives

| Taken over | Changed | Left out |
| --- | --- | --- |
| The context as a filled line, with the window as a dashed line and its name on it | The five kinds lie on each other, where the draft draws five lines, so that they need no names squeezed beside their ends | "Failed" as a row in the table of the calls: an error is no call and has no tokens |
| Marks for a compaction and a failed call, with a key that names them | The marks take the color of the text and stand in a strip above the drawing. The colors of warning and error would otherwise join the colors of the lines, which [have to be told apart](../design/0010-web-app.md#colors-that-can-be-told-apart) | |
| The rail over a small picture of the context, with two handles | It gets buttons, keys and a reset | |
| A line under the pointer with a readout | The readout stands above the charts and does not lie over them | |
| The table with time, who made the call, context, BITE and cost | It gains the number, the turn and the tokens by kind | |

After this study the branch of the drafts is no longer needed for the milestone.

## Changes

There are sixteen changes. The first six are the server's, the seventh to the thirteenth are the page's, and the last three join both. Each leaves the tool usable, and each brings its documents with it ([D0036](../decisions/2026-12-24.md#d0036-documents-change-with-the-code)). The following diagram shows what has to come before what.

```mermaid
flowchart TD
    reader["1. Reader and tables"] --> texts["6. Route of the texts"]
    reader --> events["5. Route of compactions and errors"]
    ledger["2. Ledger"] --> series["3. Series on three axes"]
    series --> calls["4. Route of the calls"]
    series --> events
    zoom["7. Zoom and rail"] --> pointer["8. Value under the pointer"]
    pointer --> charts["9. Three charts and three axes"]
    series --> charts
    charts --> marks["10. Line and marks"]
    events --> marks
    charts --> table["11. Table of the calls"]
    calls --> table
    events --> saved["12. Compactions and errors"]
    charts --> saved
    texts --> words["13. Prompt and recaps"]
    reader --> background["14. Background requests"]
    ledger --> background
    branch["15. Branch"]
    marks --> close["16. Meanings and large sessions"]
    table --> close
    saved --> close
    words --> close
    background --> close
    branch --> close
```

| Change | What it brings | Where | Questions |
| --- | --- | --- | --- |
| 1. `feat:` Read what the page of a session needs | Nothing to see yet. The initial prompt after a rewind, the size of a summary, the moment of a total, the new fields, and the indexes, in one migration and one raise of `READER_VERSION` | `transcripts/`, `ingestion/`, `database/`, `sessions/session/`, `sessions/conversation/` | Q0027, 8 |
| 2. `perf:` One ledger for the calls of a session | A page of a running session costs the server less. No answer changes. Closes G0028 | `sessions/figures/` | None |
| 3. `feat:` A series over time, calls or turns | The charts of today say their doubts at the right call. Closes G0030 | `figures/`, `overview/`, `contract`, `web/api/`, `details/over-time/` | 11 |
| 4. `feat:` Route of the calls | Nothing to see yet | `sessions/figures/`, `contract`, `web/api/` | None |
| 5. `feat:` Route of the compactions and errors | Nothing to see yet | `sessions/compactions/` and `sessions/errors/` (new), `contract`, `web/api/` | 8 |
| 6. `feat:` Route of the initial prompt and the recaps | Nothing to see yet | `sessions/texts/` (new), `contract`, `web/api/` | 5 |
| 7. `feat:` Zoom, rail and reset for the charts | The two charts of today zoom together over time. Closes B0010 | `web/charts/`, `details/over-time/` | 3 |
| 8. `feat:` The value under the pointer | A person reads an amount without unfolding the table | `web/charts/`, `details/over-time/` | None |
| 9. `feat:` The context, the kinds of token and each call | The three charts, the switch and the three axes | `web/charts/`, `details/over-time/`, `theme/sizes.css` | 1, 2, 4 |
| 10. `feat:` The auto-compact window and the marks | The line, and where compactions and errors were | `web/charts/`, `details/over-time/` | 9 |
| 11. `feat:` The table of the calls | Each call with its tokens and its cost | `details/calls/` (new) | 4 |
| 12. `feat:` What each compaction saved, and the errors | Two lists with their reasons | `details/compactions/` and `details/errors/` (new) | 4, 6, 8 |
| 13. `feat:` The initial prompt and the recaps | What the session was about | `details/texts/` (new) | 4, 5 |
| 14. `feat:` The background requests | The line among the facts | `figures/`, `overview/`, `contract`, `details/facts-of-session.tsx` | 10 |
| 15. `feat:` A branch names its original | A link to it. Closes G0065 | `overview/`, `contract`, `details/facts-of-session.tsx` | None |
| 16. `docs:` What the new figures mean, and large sessions | The page of meanings explains the turn, the context, a saving and the background requests, and how BITE and cost belong together (G0066). Trial with 50,000 calls. Brings the roadmap up to date and removes this study | `figures/meaning/`, `README.md`, `end-to-end/`, `docs/` | None |

**Tests and documents.** Every change is built test-first. The table names what each needs beyond unit tests, and the documents that it changes. [Architecture](../design/0001-architecture.md) changes with every new route and folder. "Charts" and "Figures of a session" are two new documents, which are split off from [Web app](../design/0010-web-app.md) and [Session API](../design/0013-session-api.md).

| Change | Integration tests | Stories, each at 1200 and at 320 pixels | Whole flow | Documents |
| --- | --- | --- | --- | --- |
| 1 | The migration on a filled database with a checked copy. Whole transcripts with a stop at every place. SQLite's plan for each new index | | | Transcripts, Session store, Ingestion |
| 2 | The answers of before, unchanged. A save between two slices, and one that takes a call from the unknown agent | | | Figures of a session (new), Session store |
| 3 | The three axes on a running server, with every refusal | The stories of today go on with the new answers | | Figures of a session, Session API, Session pages |
| 4 and 5 | Each route on a running server, with every refusal | | | Session API, Figures of a session |
| 6 | The same, and that no other answer and no log holds a text | | | Session API, `CLAUDE.md` |
| 7 and 8 | | Drag, keys and buttons with the real mouse and keyboard, and a touch as far as the test browser can | A zoom that asks for finer stretches, without a violation of the policy | Charts (new), Session pages, Live updates |
| 9 and 10 | | Each chart, both forms, each axis, all eight color sets, a doubtful total. The line: off, not known, two windows, a small session, a percentage | Each form of the charts under the policy | Charts, Session pages |
| 11 to 13 | | Many rows, long names, none yet, a failed request, a text with tags and a word of 5,000 letters | One transcript with a compaction, a recap and a made-up error reaches the page | Session pages, Live updates, `README.md` |
| 14 and 15 | A total, a resumed session, none, a branch with and without its original | Each state of the line | | Session API, Session pages. For 15 also Copies of a transcript |
| 16 | | The page of meanings | The page of a large session opens and zooms | Session pages, Session API, Roadmap, `README.md` |

**At the same time** can be built:

1. Changes 1, 2 and 7, which share no file of the code.
2. Changes 3 and 6. Change 8 follows change 3, because both edit `details/over-time/`.
3. Changes 4, 5, 9 and 13.
4. Changes 10, 11, 12 and 14. Change 15 follows change 14, because both edit the facts.

Changes 3 to 6 each bring files of their own to `web/api/` and add a few lines to its shared port. When two of them are built together, the second to merge rebases these lines. The same holds for the few lines with which changes 11 to 13 put their part on the page, and for the documents. Each new part of the page has its texts in a `wording.ts` of its own, so `sessions/wording.ts` stays alone. The names of all answers about one session begin alike, so one line of `ask-at-news.ts`, which change 3 writes, asks for them all.

**One migration, on purpose.** The tool keeps [the newest two copies](../decisions/2026-12-26.md#d0142-the-tool-keeps-the-newest-two-copies-of-the-database-from-before-a-migration) of the database from before a migration. A series with three of them would push out every copy from before it. Every raise of `READER_VERSION` also reads all transcripts again.

**If question 7 says so**, a seventeenth change shows the start of the initial prompt in the list. It needs change 6 and nothing else.

## Questions

The Commander's come first. The first seven can be answered in one line, such as "1A, 2A, 3A, 4A, 5A, 6A, 7B". The priorities take the start of this milestone as upcoming work. Change 2 needs no answer, so work can start at once.

### For the Commander

**1. Which charts does the page of a session draw?** R1, P3. Change 9 needs it. It is taste, and more charts make the page longer.

- **A. Three:** the context, the BITE as five kinds of token on top of each other, and the cost. One switch turns the last two from "So far" to "Each call". The upper edge of the kinds is the BITE, so nothing is missing.
- **B. Four:** the context, the BITE, the cost and the kinds, with the same switch. Each figure of the request has a chart of its own, and the BITE is drawn twice.
- **C. Every form at once,** without a switch, which is seven charts. Growth and peaks stand below each other, and no screen shows all of them.

Recommendation: A. The BITE and the cost stay in charts of their own, as asked.

**2. Do the kinds of token count in BITE or in tokens?** R1, P3. Change 9 needs it.

- **A. In BITE,** as the picked draft draws them. The chart shows where the money went. The plain tokens stand in the readout and in the table.
- **B. In tokens.** It is what the word says. Tokens read from the cache are by far the most, so the other four kinds lie flat on the ground. With this answer the kinds cannot be the chart of the BITE, so question 1 becomes B.
- **C. A choice on the page.** It shows both, for one more switch.

Recommendation: A.

**3. How does a person zoom in a chart?** R1, P3. Change 7 needs it. The rail and the buttons work in every case.

- **A. By dragging over a stretch.** The wheel scrolls the page as everywhere, and with the Ctrl or Command key held it zooms. A finger drags sideways to choose a stretch, and up or down to scroll.
- **B. Also with the bare wheel.** It is quick, and a person who scrolls down the page gets caught in the charts.
- **C. With the rail and the buttons alone.** It is the simplest, and a zoom "in one" chart is missing.

Recommendation: A.

**4. How is the page of a session laid out?** R1, P3. Changes 9 and 11 to 13 need it. Today the page fits a window of 1200 by 900 pixels, and with everything new it cannot.

- **A. One page to scroll.** At the side stand the facts and below them the initial prompt and the recaps. Beside them stand the charts with the rail, then the compactions and errors, the calls and the tokens. The facts, the three charts and the rail fit the window of 1200 by 900 together, and a story holds that. In a narrow window everything stands below each other in this order: facts, charts, prompt and recaps, compactions, calls, tokens.
- **B. The same, with tabs** for the charts, the calls and the texts. Each tab fits the window. A zoom and its calls are then never in view together.
- **C. A picture first.** The Quartermaster has A drawn with made-up figures, and the Commander says what to change before it is built.

Recommendation: A, and the first build of change 9 shown to the Commander before the others follow.

**5. How much of the initial prompt does the server hand out?** R1, because it is security, and P3. Change 6 needs it. A prompt can hold a secret that somebody pasted. Every program on this computer can ask the server ([D0016](../decisions/2026-12-24.md#d0016-the-local-server-answers-only-its-own-pages)), as it can already read the transcripts of the same user. Another user of the computer cannot read those, but can ask the server.

- **A. The whole prompt,** up to 50,000 characters, on the page of its session. It is what the request asks for.
- **B. Only its first 500 characters.** Most prompts still tell what the session is about, and what was pasted further down stays inside.

The recaps are given whole in both cases.

Recommendation: A.

**6. Can the Commander make one throwaway session that meets an API error?** R1, because it is work outside the project, and P3. Change 12 shows errors, and no real row of one has been seen.

- **A. Yes.** For example, the Commander starts Claude Code in an empty folder, turns the network off, sends a prompt, waits for the error, turns the network on and goes on. An agent then reads the form of the rows.
- **B. No.** The page is built on public reports with made-up rows, and says "None seen" until one comes. If the shape is another, the reader has to be mended then, and errors whose transcript is gone are lost.

Recommendation: A. It takes minutes, and also shows whether Claude Code writes a row for each attempt that it repeats.

**7. Does the list show the start of the initial prompt for a session without a title?** R1, because the list would show a text that a person typed, and P4, because no change waits for it. Today it says "Untitled session" with the start of the ID. The trial at the end of the second milestone could not tell two such sessions apart.

- **A. Yes, the first 80 characters,** only while there is no title, and marked as the prompt. It tells sessions apart. The start of a prompt is then in view on the first page, for whoever looks at the screen.
- **B. No.** The page of the session shows the prompt, one click away. Of 16 real sessions one had no title, and that one had no call.
- **C. Yes, on every row.** The list says more and gets longer.

Recommendation: B for now, because such sessions are rare here. A is one small change later.

### For the Quartermaster

Questions 8 to 10 wait for the Commander first, and question 11 does not.

**8. How does the page show what a compaction saved, when its own request is in no transcript?** R4, P3. Changes 1, 5 and 12 need it. [D0133](../decisions/2026-12-26.md#d0133-what-a-compaction-saved-is-its-net-saving) forbids calling a saving net while its cost side is not known, and that is so for every compaction seen.

- **A. An estimate that says so.** The page shows "about" with the net saving, and names the estimated part beside the known ones. The estimate takes the request as reading the conversation from the cache and writing a summary of the stored length. It makes D0133 more exact, so the Commander should see it.
- **B. Two bounds.** "Between 900,000 and 1,300,000." It is always true and harder to read.
- **C. Without the request.** "Saved before its own request", never called net. It claims nothing, and is always too high.

Recommendation: A. The unknown part was about 5% of the saving in the middle case.

**9. Does an old session get the line of the auto-compact window?** R4, P3. Change 10 needs it. The window is known only by today's settings, and nobody knows what they were then.

- **A. Yes, named "by today's settings".** It is what a person compares with. The marks of the automatic compactions show where it really happened. It can be wrong for a session from before a change of the settings.
- **B. Only while the session runs.** It is hardly ever wrong, and most sessions lack the line.
- **C. The history remembers the window** that held when a session was read. It is right from then on, for one more table and a reading of the settings by the ingestion, which [D0123](../decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code) allows for the page of the settings only.

Recommendation: A.

**10. Do the background requests count in the cost at the top of the page and in the list?** R4, P3. Change 14 needs it. D0029 makes them a line of their own and says that the sum on the page then matches Claude Code.

- **A. No. The cost stays that of the listed calls,** as in the list and in the charts. Below it stand the background requests, and the sum of both as "By Claude Code's own count", with its moment. Every figure of the tool goes on meaning the same.
- **B. Yes.** The first figure matches Claude Code. It then jumps when a session ends, differs from the end of the chart, and is higher for ended sessions than for running ones.

Recommendation: A.

**11. Where does a call of an agent stand on the axis of turns?** R3, P3. Change 3 needs it. D0057 left it to this study.

- **A. In the turn that ran when it was answered.** The order of time holds on every axis, so one window serves all three and a running total only grows. A turn then also shows work that an earlier turn started.
- **B. In the turn that started the agent.** It tells what a turn set in motion. More than half of the agents' calls would stand before calls that came earlier, a window on turns would be none on time, and the total at a turn would still change hours later.
- **C. Not at all.** Turns show the main conversation alone, and most of the cost is missing.

Recommendation: A. What a turn set in motion fits the fifth milestone, which shows the tree of the agents.

### Already logged

**[Q0027](../questions/Q0027-initial-prompt-after-a-rewind-to-the-first-prompt.md)**, which prompt is the initial one after a rewind to the first, is needed before change 1. The study plans with the suggested answer, the prompt with which the conversation begins now, and [says](#the-texts) what falls away otherwise.

**[Q0024](../questions/Q0024-history-saved-before-copies-and-rewinds-were-mended.md)** asks whether the history is started afresh once. If the Commander wants that, the best moment is right after change 1, because everything is then read by the new reader once and not twice.

## Risks and out of scope

### Risks

- **A new reading does not bring back what is gone.** For a session whose transcript Claude Code has deleted, the moment of its total, the size of its summaries and the prompt after a rewind stay unknown. The page says "not known" there. Starting with change 1 keeps this loss small.
- **The first start after change 1 is slow.** It copies the database, adds the indexes and reads all transcripts again. The page already says that transcripts are being read.
- **The numbers of calls can shift.** When a transcript of an agent is read late, earlier calls get higher numbers. A window over calls then shows other calls than before. A window that follows the end, and one over time, do not.
- **Rewinds are rare in what was seen.** A rewind to before a compaction would bring the large context back, and what the compaction saved would then be too high. The calculation therefore stops at a call whose context is above the one before the compaction. The defect [B0004](../backlog/B0004-a-rewind-that-a-command-follows-is-missed.md) can put two turns into one, which this milestone shows for the first time.
- **The ledger holds derived figures.** Every mistake in throwing it away shows old figures. It therefore has the same counter as the sums, and no second rule.
- **An event of a very large session can still take most of a second** when it touches the main conversation. The target of change 16 shows whether the page then has to ask less often.
- **Drag and touch are hard to test.** The test browser imitates a finger, and no other browser runs in the checks. The server answers only on its own computer, so a phone cannot open the page. The Commander tries change 7 once with a trackpad, and with a finger if the computer has a touch screen.
- **More of Recharts can break the policy.** Areas and bars are new parts of it. The tests of the whole flow open each under the content security policy.
- **The colors of five areas** that touch each other are easier to compare than thin lines, but nobody with a color vision deficiency has looked at them. The fixed order and the key carry the meaning.
- **The page grows.** `details/` gets four new subfolders and the design documents two new files. The changes split them as they go, and not at the end.

### Out of scope

- **The tree of the agents** and the figures of each: the fifth milestone. This one names who made a call, and counts the calls of agents in every chart but that of the context.
- **Tool and skill calls** and what they cost: the seventh.
- **Figures over a project or over everything:** the sixth.
- **The usage limits and the start beside Claude:** the fourth.
- **A search, a filter or an order for the list:** question Q0029.
- **Requests without an answer,** as [above](#the-api-errors), and the charge for web searches in the tool's own cost (G0019).
- **A picture or a file of the charts to keep,** and a window in the address that can be shared. Nobody has asked for them.
- **A session that is known only from copies** (G0060) and calls that could not be read (G0023). Both stay as they are, and a branch can lead to such a session.
