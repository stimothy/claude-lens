---
id: "0013"
title: Session API
description: "Which routes tell the pages about sessions and the reading, which events say that something changed, what each answer holds and may leave open, how the figures are worked out, how a running session is recognized, and what a page has to keep to."
createdAt: 2026-12-24T22:16:05Z
updatedAt: 2026-12-26T20:43:38Z
---

# Session API

The pages of the web app learn about sessions through routes of the [local server](0012-http-server.md). Three of them tell what the history holds, a fourth tells how the reading of the transcripts goes, and a fifth is a stream of events that says when to ask again. The page with the [list of the sessions](0016-session-pages.md#the-list-of-sessions) asks for the list and for the state of the reading, and the [page of one session](0016-session-pages.md#the-page-of-a-session) for that session as a whole, then for its series, and for the same state. Every page [listens to the events](0015-live-updates.md).

Three topics answer them. In `sessions`, the folder `overview/` holds the controller, the service and the queries over sessions, and `figures/` works out what the calls of a session have used. Both only read the [history](0009-session-store.md). The [ingestion](0011-ingestion.md) tells of itself, and `live` sends the events. `live` knows neither the history nor the ingestion: the start-up code tells it what changed.

## The routes

| Route | What it answers | Type in `packages/contract` |
| --- | --- | --- |
| `GET /api/sessions` | A page of the list of sessions | `SessionList` |
| `GET /api/sessions/:id` | One session as a whole | `SessionDetails` |
| `GET /api/sessions/:id/series` | The calls of one session over time | `SessionSeries` |
| `GET /api/reading` | [How the reading of the transcripts goes](#the-state-of-the-reading) | `ReadingState` |
| `GET /api/events` | [A stream of events](#the-events) that say what changed | `LiveEvents` |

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
| 503 | The page asks for events, and 100 streams are open | `{"error":"too-many-streams"}` |
| 503 | The page asks for events, and the server is stopping | `{"error":"stopping"}` |

Every answer carries [the headers of the server](0012-http-server.md#the-answers), among them `Cache-Control: no-store`. An error behind the status 500 is logged [in a form that quotes nothing](0012-http-server.md#what-is-logged-of-an-error). So is a history that cannot be read, but not for each request, because every open page would ask again and again. It is logged when it begins, and once more only when the history has answered in between or when SQLite gives another number for the failure. The three routes of the sessions share what they know of this. The other statuses are not logged.

## What an answer shows of a session

The list and the answer about one session show the session's title and the folder of its project, and so may anything that can reach the server. The answer about a branch also shows the title of its original. Of the other [texts of the history](0009-session-store.md#texts) no route shows any: not the initial prompt, a recap or the description of an agent. Neither the branch nor the path of a transcript is shown. The series holds only times and figures.

### In the list

| Field | What it says |
| --- | --- |
| `title` | The title that the user gave, or else the one that Claude Code made up. `null` when there is neither |
| `project` | The folder of [the project](0009-session-store.md#projects). `null` while no folder of the main conversation was read, such as when only the transcript of an agent was |
| `startedAt` | The earliest start of the main conversation or an agent. `null` while none was read, also when `lastActiveAt` is known: a request does not say when its conversation started, and neither does a call of [the unknown agent](0009-session-store.md#whose-a-row-is) |
| `lastActiveAt` | When the main conversation or an agent [last did something](0009-session-store.md#where-an-agent-started), or its start while it has done nothing. `null` when nothing with a time was read, and then `startedAt` is `null` too |
| `running` | [Whether the session runs](#whether-a-session-runs) |
| `models` | The models that answered, the one with the most calls first. The `name` of one that the [catalog](0005-pricing.md#the-catalog) does not know is `null`. An ID that does not pass [the guard for names](0007-transcripts.md#what-leaves-a-row) is shown as `<withheld>`, and all of these count as one model |
| `calls`, `usage` | The number of calls, and what they have used, those of the agents included |
| `isIncomplete` | Whether the server knows of rows of the session that the history lacks, so that every figure can be too low |

The `usage` holds the BITE, the cost, the tokens by kind and the web searches. Two counts say how far it can be trusted. `callsWithoutPrice` counts the calls that [have no price](0005-pricing.md#what-is-reported): their tokens are in the sums, and nothing of them is in the BITE and the cost. `callsInDoubt` counts the calls whose usage has a part that the reader does not know.

**A session is incomplete** for one of two reasons: a part of a transcript could not be saved, so that the transcript was [set aside](0011-ingestion.md#a-file-that-is-set-aside), or a transcript or the folder of its agents cannot be opened, such as when its access rights forbid it, or is a link, which is not followed. The second counts only when the place of the file or folder tells its session. `isIncomplete` says nothing of rows that are still to be read, which the `activity` of [the reading](#the-state-of-the-reading) tells. After a start or a pause of the reading it can be `false` until the reading meets the obstacle again. When the transcript behind the mark is deleted, the mark goes too, although the unread rows are lost: at the next look at the files for one that was out of reach, but only with the next start of the server or the end of a pause for one that was set aside.

**The order.** The session that was active last comes first. Sessions of the same time follow the order in which the history got to know them, the newest first, and those without a time come last of all. `next` is the place of the last session of the page in this order, and `null` on the last page. The page hands it back as `before` and takes nothing from it, because its form may change.

**What changes between two pages.** `next` is a place in the order and not a picture of the list at one moment. A session that is new to the history, or whose time changes, can come to stand before the place that the page has reached. It is then on no later page, and it stands at the start of the list only if it was active last of all. This is common while old transcripts are read for the first time. In rare cases a session is shown twice: one that has only a start, when an earlier start is read. A session that does not change is neither left out nor shown twice. A page that learns of a change therefore [loads everything that it shows again](#what-a-page-has-to-keep-to).

### On its own

A session on its own has all fields of the list and five more:

| Field | What it says |
| --- | --- |
| `agents` | How many agents the session has started, as far as [a row of them was read](0009-session-store.md#which-agents-a-session-has-started). The main conversation is not among them, and neither is [the unknown agent](0009-session-store.md#whose-a-row-is) |
| `context` | How full the context was at the last call of the main conversation. `null` while that has made no call |
| `missingPrices` | For how many calls no price is known, by the property that the catalog lacks |
| `rowsNotUnderstood` | How many rows of the transcripts were of an unknown kind or could not be read. A row of which only a part was unknown is not among them |
| `branchedFrom` | [The session that this one was branched from](0021-copies-of-a-transcript.md#what-a-branch-says-of-itself), whose calls do not count here. `null` when no such session is known |

**The context** is the prompt of the call: its uncached input, what it wrote to the cache and what it read from there. This is the same count as Claude Code's own status line shows, whose [documentation](https://code.claude.com/docs/en/statusline) says that `context_window.total_input_tokens` "is the sum of input_tokens, cache_creation_input_tokens, and cache_read_input_tokens". The tokens that the model wrote are not in it. They stand beside it in `tokens`, together with the parts. How large a share of the window this is, the answer leaves out.

**The original of a branch** is told with three fields. `id` is its ID, and `isInHistory` says whether the history has it, so that the page of the branch can lead to it. `title` follows the same rule as in the list. It is `null` for a session without a title and for one that the history does not have. One look-up by the key of the branch finds all three, and it goes through no agent and no call.

### Over time

The series divides the time from `from` to `to` into buckets of the same length, at most as many as `points` allows. Each bucket says when it begins, how many calls were answered in it, how many of these have no price or are in doubt, and three figures each for the BITE and the cost:

- **`sum`** is that of all calls in the bucket.
- **`highest`** is the highest that a single call in the bucket has, so a single peak is not lost in a wide bucket. The highest BITE and the highest cost can come from different calls.
- **`runningTotal`** is that of all calls from the start of the session to the end of the bucket, also when the series begins later.

A bucket without calls is left out. `from`, `to` and `bucketLengthInMilliseconds` say what the series covers. All three are `null` when the session has made no call, also when a part of it was asked for. A call has no price for the same reasons as in the list, and a bucket in which no call has one shows 0. `callsWithoutPrice` tells this from calls that cost nothing.

The running totals also hold the calls from before the series, which stand in no bucket. `doubtsBefore` says how many of these have no price and how many are in doubt. Both counts are 0 when nothing is before the series. A page that shows how far a running total can be trusted adds the counts of the buckets up to that point to `doubtsBefore`.

## The state of the reading

The figures of the pages can only be as good as the reading. `GET /api/reading` says how that goes, as it is at the moment of the request:

| Field | What it says |
| --- | --- |
| `activity` | `reading` while there is something of the start, or of the time after a pause, that was not read yet. Sums can still grow. `following` when the reading has caught up. `paused` when it could not go on and tries again by itself. `stopped` before it has begun, and at the end of the server |
| `pausedBy` | The failure behind a pause, and otherwise `null` |
| `transcriptsFolder` | `missing` while the folder `projects`, in which Claude Code keeps its transcripts, is not there. `present` otherwise, also until the server has looked and when the folder cannot be read |
| `filesSetAside` | The transcripts of which a part could not be saved, each with its session, its agent, or `null` for the main conversation, and the failure |
| `problems` | What [cannot be followed](0008-following-transcripts.md#problems) now: the `kind`, the `code` of the operating system or `null`, the session or `null` when the place does not tell it, and the time since when. A problem that is over is no longer among them |
| `agentFileProblems` | What was not understood in the small files about agents or kept one from being saved, each with the number of files that have it |
| `noticeFailure` | The last error that came up while pages were to be told of a change, and how many there were. `null` when there was none. It holds up neither the reading nor the figures |

**A failure** consists of the class and the code of its error and its time. Its `message` is `null` unless the class stands on [the one list](0012-http-server.md#what-is-logged-of-an-error) of those that quote nothing.

**No path is shown**, neither for a problem nor for a transcript that was set aside, because a path names the folder of a project. The `kind` says what is wrong without it. The type `FollowingProblemKind` in `packages/contract` explains each. On a platform other than macOS, `notWatched` without a code always stands among the problems. It is no fault, and says that changes are found a little later, by the [regular sweep](0008-following-transcripts.md), and not at once.

**A missing folder is a state.** Claude Code makes `projects` when it is first used on a computer, so nothing is wrong while it is not there. The follower [tells it as a problem](0008-following-transcripts.md#problems), an `unreadableFolder` of `projects` itself with the code `ENOENT`. The answer turns that into `transcriptsFolder`, and leaves out both this problem and a `notWatched` with the same code. Every other problem stays. A link that leads nowhere, such as to a disk that is not attached, gives the same code and counts as missing too. Something is wrong then, but the state says which folder is not there, and a problem would not.

**A long list is cut.** Each of the three lists holds at most 100 `items`, and `total` says how many there are. The transcripts and the problems begin with the newest, and what is wrong in the small files with what most files have. Entries that are equal in this stand in the order of the text of all that is shown of them. Two requests therefore show the same ones, as long as nothing has changed.

## The events

`GET /api/events` is a stream of [server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html), which a page opens with the `EventSource` of the browser. An event only says that something changed, and the page then asks the route that tells it. There are three kinds, and the data of each is an object in JSON:

| Event | Data | When |
| --- | --- | --- |
| `sessions` | `sessionIds`: the sessions of which something changed, at most 100. `null` when they are more, and any session can then be among them | Something was saved for these sessions, or `isIncomplete` of them changed |
| `reading` | `{}` | [The state of the reading](#the-state-of-the-reading) changed |
| `running` | `{}` | [Which sessions run](#whether-a-session-runs) changed, or whether that is known |

```mermaid
sequenceDiagram
    participant Ingestion as IngestionService
    participant Hub as EventHub
    participant Page
    participant Routes
    Page->>Hub: opens a stream
    Hub-->>Page: the stream is open
    Page->>Routes: asks for all that it shows
    Ingestion->>Hub: has saved session A
    Hub-->>Page: event sessions with A, at once
    Page->>Routes: asks for A
    Ingestion->>Hub: has saved A and B, several times in the same second
    Hub-->>Page: event sessions with A and B, when the second is over
    Page->>Routes: asks for A and B
```

**The first change goes out at once, and what follows within a second goes out together.** A running session is saved to many times a second, and no page needs to ask as often. When the page has not taken the last events yet, the next ones wait until it has. What waits is one set of changes and no queue, so a page that does not read costs no more than another.

**No event is remembered.** A page that was away learns nothing of what it missed, and asks for everything when its stream opens. The events have no ID, and the server ignores one that a browser sends.

**Which sessions run is looked at every 5 seconds**, because no transcript changes when a session starts or ends. The server looks only while a stream is open, and once before each stream opens. A session that starts and ends between two looks is not told of, unless a page was told that it runs. The routes read [the markers](#whether-a-session-runs) anew for each request, so a page that asks between two looks can learn something that no look finds. The server therefore compares what a route tells with the last look. When the two differ, the next look sends `running`, whatever it finds itself, and the page asks again.

**At most 100 streams are open at once**, over all pages and programs. A page that leaves makes room. A `HEAD` request is answered without a stream, because nobody would read or end it.

**A stream never breaks off by an error.** When a mistake in the code keeps an event from being sent, the server logs it and ends the stream as usual, and the page opens another one. A mistake while looking which sessions run ends no stream. It is logged once and not again while it lasts, the looks go on, and the first good one sends `running`. The streams also end as usual at [a stop](0012-http-server.md#health-and-stop).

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

Claude Code writes a marker for each program that runs a session: a file in the folder `sessions` of its own folder, `.claude` in the user's home folder. The file is named after the number of the process and holds the ID of the session. The format is not documented and can change. `RunningSessionFiles` in the topic `transcripts` reads the markers anew for each request. [The events](#the-events) look at them too. It takes the ID from them and nothing else.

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

The [live updates](0015-live-updates.md) of the web app keep to the rules on the stream for every page.

- **It asks for everything that it shows each time its stream opens**, also when it opens again by itself. The `EventSource` of a browser says so with its event `open`. It asks after that and not before, so nothing can change unseen between the answer and the stream.
- **It opens a new stream itself after a refusal.** An `EventSource` connects again by itself when a stream ends, but gives up when the answer is an error such as the status 503.
- **All pages of a browser share one stream.** A browser keeps at most six connections to one address open, and a stream holds one for as long as it lasts. With a stream for each page, the sixth open page would leave no connection for any request, not even for the one that stops the server.
- **It takes news of any session as news of the one that it shows as a whole**, because the answer about a branch names another session, which can be saved later or get another title.
- **It takes the status 404 for a session from an event as nothing to show**, and not as an error. The event can name a session that the history does not have, or not yet, such as one whose only transcript cannot be opened.
- **It has at most one request in flight for a session as a whole, and one for its series.** When it learns meanwhile that the session has changed, it asks once more after the answer. It never cancels a request because of a change: while a session is being saved to again and again, no request would ever end.
- **It loads everything of the list that it shows again when it learns of a change**, and shows each ID once. A page that shows one part at a time asks for this part again, and one that joins several parts asks for them again from the start. Adding only the next part to what was loaded before can [leave a session out or show it twice](#in-the-list).
- **It lets its request end when the user goes to another page of the app**, because the answer is kept for the way back. When the user closes the page or loads it anew, the browser cancels the request, and the server stops working on it.
- **It shows `null` as something that is not known**, and never as 0 or as an empty text.
- **It shows the calls without a price** beside a BITE or a cost, and that a session is incomplete, because the figures are too low then. Beside a cost, it also says when the session made web searches, whose charge is not in it.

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

Four limits follow from the way the figures are worked out:

- **A session that is being saved to gains nothing from what is remembered.** Its sums are worked out anew after each saving.
- **Every request for a series goes through all calls from the start of the session**, also for a short part at its end, because the running totals begin there.
- **A session that is watched while it runs is gone through again and again.** Each event that names it starts one pass over all its calls for the session as a whole and one for its series. A second page that shows the same session adds a pass for its own series. An event comes at most [once a second](#the-events), and a page asks once more only after an answer, so a large session is read as fast as the server can answer, and not faster. An event about other sessions makes the page ask for the session as a whole [too](0015-live-updates.md#what-a-page-asks-for). Nothing was saved for it then, so its sums are still remembered and its calls are not gone through again.
- **The list looks at every agent of the history** to find the latest activity, because no index knows it.

## How it is tested

The counters, the order of saving and asking, and the controller have unit tests without a database. The queries are tested against a real one, and tests read SQLite's plan for the calls of a session, for the last one of a conversation and for the original of a branch. Integration tests save between two slices, read made-up markers in a temporary folder, and ask a running server for all routes. Others have a running server read the made-up transcripts of a session, of its branch and of a branch of that one. Some of these fail when a text shows in an answer that must not be there, when the server answers nobody else while it works, and when it works on after the page has left. The unit tests of the events and their second move a made-up clock on, one step at a time. Tests with a running server add a row to a made-up transcript, make the missing folder of the transcripts, forbid the reading of a transcript and allow it again, and start a made-up session, and wait each time for the event. Another adds the transcript of an original while its branch is already read, and waits until the server knows it. On a platform that is [not watched](0008-following-transcripts.md#events-and-sweeps), only the next sweep finds what such a test writes, 30 seconds later, so a test that waited in real time would pass on macOS alone. Such a server reads real files, so it can set the timer that holds an event back only after a step of the clock. After a single step, the event would then never come. The clock of these tests, `ServerClock`, therefore goes on step by step until what the test waits for has come, and [the linter](0004-workspace-and-checks.md#import-boundaries) refuses to import the clock with single steps in an integration test. No test measures time.

The checks in CI run all of these tests on Linux. They also run the [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) there, in which pages ask the built server and listen to its events. The markers and transcripts of all these tests are made up, so those that a real Claude Code writes on Linux are untried.

Not tested are Windows, the marker of another user, and a computer that is started again while a marker stays behind. The last one is tested only with a made-up time of the start.
