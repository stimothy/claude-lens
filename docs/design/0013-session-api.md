---
id: "0013"
title: Session API
description: "Which routes tell the pages about sessions, what each answer holds and may leave open, how the figures are worked out and remembered, how a running session is recognized, and what a page has to keep to."
createdAt: 2026-12-24T22:16:05Z
updatedAt: 2026-12-25T01:23:07Z
---

# Session API

The pages of the web app learn about sessions through three routes of the [local server](0012-http-server.md). Two folders of the topic `sessions` answer them: `overview/` holds the controller, the service and the queries over sessions, and `figures/` works out what the calls of a session have used. Both only read the [history](0009-session-store.md). The [list of the sessions](0010-web-app.md#the-list-of-sessions) asks the first route, and no page asks the other two yet. Nothing fills the history while the server runs, because it does not start the [ingestion](0011-ingestion.md) so far.

## The routes

| Route | What it answers | Type in `packages/contract` |
| --- | --- | --- |
| `GET /api/sessions` | A page of the list of sessions | `SessionList` |
| `GET /api/sessions/:id` | One session as a whole | `SessionDetails` |
| `GET /api/sessions/:id/series` | The calls of one session over time | `SessionSeries` |

`:id` is the ID that Claude Code gave the session. The parameters stand in the address:

| Route | Parameter | Allowed | Without it |
| --- | --- | --- | --- |
| List | `limit` | 1 to 100 sessions | 50 |
| List | `before` | The `next` of an earlier page | The start of the list |
| Series | `from`, `to` | A moment in UTC in the form of ISO 8601, such as `2026-01-15T10:00:00Z`. `to` may not lie before `from`, and both belong to the series | The first and the last call |
| Series | `points` | 1 to 1,000 buckets | 500 |

A parameter that a route does not know is ignored, and of one that is given twice the first counts.

The routes answer with these statuses, beside those that [the server](0012-http-server.md#the-answers) gives by itself:

| Status | When | What it says |
| --- | --- | --- |
| 200 | The answer is there | The type of the route |
| 400 | A parameter cannot be used | `{"error":"bad-request","parameter":"limit"}`, with the name of the parameter and never its value |
| 404 | The history does not have the session | `{"error":"not-found"}` |
| 499 | The page has gone before its answer was ready | Nothing, and nobody receives it |
| 500 | Something failed that nobody foresaw | `{"error":"internal-error"}` |
| 503 | The history cannot be read for now, such as when it is damaged | `{"error":"history-unavailable"}` |

Every answer carries [the headers of the server](0012-http-server.md#the-answers), among them `Cache-Control: no-store`. An error behind the status 500 is logged [in a form that quotes nothing](0012-http-server.md#what-is-logged-of-an-error). The other statuses are not logged.

## What an answer shows of a session

The list and the answer about one session show the session's title and the folder of its project, and so may anything that can reach the server. Of the other [texts of the history](0009-session-store.md#texts) no route shows any: not the initial prompt, a recap or the description of an agent. Neither the branch nor the path of a transcript is shown. The series holds only times and figures.

### In the list

| Field | What it says |
| --- | --- |
| `title` | The title that the user gave, or else the one that Claude Code made up. `null` when there is neither, or when the reader held it back |
| `project` | The folder of [the project](0009-session-store.md#projects). `null` while no folder of the main conversation was read, such as when only the transcript of an agent was |
| `startedAt` | The earliest start of the main conversation or an agent. `null` while none was read, also when `lastActiveAt` is known: a request does not say when its conversation started, and neither does a call of [the unknown agent](0009-session-store.md#whose-a-row-is) |
| `lastActiveAt` | When the main conversation or an agent [last did something](0009-session-store.md#where-an-agent-started), or its start while it has done nothing. `null` when nothing with a time was read, and then `startedAt` is `null` too |
| `running` | [Whether the session runs](#whether-a-session-runs) |
| `models` | The models that answered, the one with the most calls first. The `name` of one that the [catalog](0005-pricing.md#the-catalog) does not know is `null`. An ID that does not pass [the guard for names](0007-transcripts.md#what-leaves-a-row) is shown as `<withheld>`, and all of these count as one model |
| `calls`, `usage` | The number of calls, and what they have used, those of the agents included |

The `usage` holds the BITE, the cost, the tokens by kind and the web searches. Two counts say how far it can be trusted. `callsWithoutPrice` counts the calls that [have no price](0005-pricing.md#what-is-reported): their tokens are in the sums, and nothing of them is in the BITE and the cost. `callsInDoubt` counts the calls whose usage has a part that the reader does not know.

**The order.** The session that was active last comes first. Sessions of the same time follow the order in which the history got to know them, the newest first, and those without a time come last of all. `next` is the place of the last session of the page in this order, and `null` on the last page. The page hands it back as `before` and takes nothing from it, because its form may change.

**What changes between two pages.** `next` is a place in the order and not a picture of the list at one moment. A session that is new to the history, or whose time changes, can come to stand before the place that the page has reached. It is then on no later page, and it stands at the start of the list only if it was active last of all. This is common while old transcripts are read for the first time. In rare cases a session is shown twice: one that has only a start, when an earlier start is read. A session that does not change is neither left out nor shown twice. A page that learns of a change therefore [loads everything that it shows again](#what-a-page-has-to-keep-to).

### On its own

A session on its own has all fields of the list and four more:

| Field | What it says |
| --- | --- |
| `agents` | How many agents the session has started. The main conversation is not among them, and neither is [the unknown agent](0009-session-store.md#whose-a-row-is) |
| `context` | How full the context was at the last call of the main conversation. `null` while that has made no call |
| `missingPrices` | For how many calls no price is known, by the property that the catalog lacks |
| `rowsNotUnderstood` | How many rows of the transcripts were of an unknown kind or could not be read. A row of which only a part was unknown is not among them |

**The context** is the prompt of the call: its uncached input, what it wrote to the cache and what it read from there. This is the same count as Claude Code's own status line shows, whose [documentation](https://code.claude.com/docs/en/statusline) says that `context_window.total_input_tokens` "is the sum of input_tokens, cache_creation_input_tokens, and cache_read_input_tokens". The tokens that the model wrote are not in it. They stand beside it in `tokens`, together with the parts. How large a share of the window this is, the answer leaves out.

### Over time

The series divides the time from `from` to `to` into buckets of the same length, at most as many as `points` allows. Each bucket says when it begins, how many calls were answered in it, how many of these have no price or are in doubt, and three figures each for the BITE and the cost:

- **`sum`** is that of all calls in the bucket.
- **`highest`** is the highest that a single call in the bucket has, so a single peak is not lost in a wide bucket. The highest BITE and the highest cost can come from different calls.
- **`runningTotal`** is that of all calls from the start of the session to the end of the bucket, also when the series begins later.

A bucket without calls is left out. `from`, `to` and `bucketLengthInMilliseconds` say what the series covers. All three are `null` when the session has made no call, also when a part of it was asked for. A call has no price for the same reasons as in the list, and a bucket in which no call has one shows 0. `callsWithoutPrice` tells this from calls that cost nothing.

The running totals also hold the calls from before the series, which stand in no bucket. `doubtsBefore` says how many of these have no price and how many are in doubt. Both counts are 0 when nothing is before the series. A page that shows how far a running total can be trusted adds the counts of the buckets up to that point to `doubtsBefore`.

## How the figures are worked out

A price depends on the catalog, and the history holds none, so the server prices each call when the figures are asked for. A figure therefore always follows the catalog that ships with the server. `FiguresService` reads the calls of a session in slices of 2,000. After each slice it lets everything else run that waits for the thread, such as another request.

What all calls of a session add up to is remembered, for the 500 sessions that were asked for last. Three rules keep a remembered sum right:

- **Each session has a counter.** `SessionService` raises the counters of the sessions that a section names in the same call that saves it, and their sums are forgotten.
- **A sum is remembered only when the counter stood still** while it was worked out. Something that is saved between two slices could be half in it.
- **Whoever asks at the same time shares one computation**, but only while the counter is the one that it began with. Later askers wait for a second one, which starts after the first. A session never has more than one that runs and one that waits.

```mermaid
sequenceDiagram
    participant First as First page
    participant Figures as FiguresService
    participant Saving as SessionService
    participant Second as Second page
    First->>Figures: asks for the sums
    Figures->>Figures: reads and prices the first slice
    Saving->>Figures: has saved calls of the session, raises the counter
    Second->>Figures: asks for the sums
    Figures->>Figures: prices the other slices
    Figures-->>First: gives the sums and does not remember them
    Figures->>Figures: starts again for the second page
    Figures-->>Second: gives the new sums and remembers them
```

A computation stops after its slice once every page that waits for it has gone. A page that asks at that moment gets a computation of its own and never the failure of the one that stops. The series is neither remembered nor shared.

**The parts of an answer are read one after the other.** When something is saved in between, an answer can hold the older time of a session beside newer sums. The next answer puts this right.

## Whether a session runs

Claude Code writes a marker for each program that runs a session: a file in the folder `sessions` of its own folder, `.claude` in the user's home folder. The file is named after the number of the process and holds the ID of the session. The format is not documented and can change. `RunningSessionFiles` in the topic `transcripts` reads the markers anew for each request, and nothing looks at them in between. It takes the ID from them and nothing else.

A session is `running` when one of its markers counts. A marker counts only under these conditions:

- its name is a whole number above 0 and below 2^31, with the ending `.json`,
- a process of the same user with this number is alive, and
- it was written after the computer started.

A marker of a living process that cannot be read, is no regular file, is larger than 64 KB or names no session is read once more, because it may just be being written. If it still says nothing, any session could be the one that it stands for. Every session without a marker of its own is then `unknown` instead of `notRunning`. The same holds when the folder cannot be read. When the folder is missing, no session runs.

What this cannot tell:

- When a program crashes and the system gives its number to another process of the user, the session shows as running until that process ends.
- A session that runs in a container or as another user shows as not running.
- A user who has moved the folder of Claude Code with `CLAUDE_CONFIG_DIR` sees every session as not running.

## What a page has to keep to

- **It has at most one request in flight for a session.** When it learns meanwhile that the session has changed, it asks once more after the answer. It never cancels a request because of a change: while a session is being saved to again and again, no request would ever end.
- **It loads everything of the list that it shows again when it learns of a change**, and shows each ID once. A page that shows one part at a time asks for this part again, and one that joins several parts asks for them again from the start. Adding only the next part to what was loaded before can [leave a session out or show it twice](#in-the-list).
- **It lets its request end when the user goes to another page of the app**, because the answer is kept for the way back. When the user closes the page or loads it anew, the browser cancels the request, and the server stops working on it.
- **It shows `null` as something that is not known**, and never as 0 or as an empty text.
- **It shows the calls without a price** beside a BITE or a cost, because these are too low then. Beside a cost, it also says when the session made web searches, whose charge is not in it.

## What it costs

The measurements come from the built server and histories with made-up calls, on a computer with little other work. "Another request" is the longest wait of one that was sent meanwhile.

| What was asked | 305,000 calls in 3,000 sessions, the largest with 5,000 | 2 million calls in 5,000 sessions, the largest with 50,000 | 2 million calls in one of 30 sessions |
| --- | --- | --- | --- |
| The first 50 sessions, for the first time | 0.18 s | 0.76 s | 17.6 s |
| The same again | 8 ms | 14 ms | 4 ms |
| The largest session, for the first time | 0.09 s | 0.56 s | 17.5 s |
| The same again | 4 ms | 4 ms | 4 ms |
| Its series | 0.07 s | 0.59 s | 18.1 s |
| Another request | 0.07 s | 0.08 s | 0.04 s |

Three limits follow from the way the figures are worked out:

- **A session that is being saved to gains nothing from what is remembered.** Its sums are worked out anew after each saving.
- **Every request for a series goes through all calls from the start of the session**, also for a short part at its end, because the running totals begin there.
- **The list looks at every agent of the history** to find the latest activity, because no index knows it.

## How it is tested

The counters, the order of saving and asking, and the controller have unit tests without a database. The queries are tested against a real one, and a test reads SQLite's plan for the calls of a session and for the last one of a conversation. Integration tests save between two slices, read made-up markers in a temporary folder, and ask a running server for all three routes. Some of these fail when a text shows in an answer that must not be there, when the server answers nobody else while it works, and when it works on after the page has left. No test measures time.

Not tested are Linux and Windows, the marker of another user, and a computer that is started again while a marker stays behind. The last one is tested only with a made-up time of the start.
