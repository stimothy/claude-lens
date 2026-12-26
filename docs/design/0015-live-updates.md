---
id: "0015"
title: Live updates
description: "How the pages of a browser share one stream of events, what each event makes a page ask for, what a page says when it has lost the server or has stopped it, and how it shows the state of the reading."
createdAt: 2026-12-25T03:39:37Z
updatedAt: 2026-12-26T20:43:38Z
---

# Live updates

A page of the [web app](0010-web-app.md) shows new figures without being loaded anew. The server tells through a [stream of events](0013-session-api.md#the-events) that something has changed, and the page asks for it again. This document explains the three topics of the web app that do this:

| Topic | What it holds |
| --- | --- |
| `live` | The stream, how the pages share it, and what an event makes a page ask for |
| `connection` | The notice of a page that gets no updates, and the button that stops the server |
| `reading` | What a page says of the reading of the transcripts |

One rule stands above all others: **asking too often is harmless, and a missed change shows old figures for good.** Whenever a page can have missed something, it asks for everything that it shows.

## One stream for all pages

A browser opens only six connections to one address, and a stream takes one of them for as long as it lasts. All pages of a browser therefore share one stream. One page is the leader: it has the stream and passes on what it hears. The others follow it.

The browser itself chooses the leader, through a lock of its Web Locks API. Each page asks for the lock once, and the browser gives it to one page at a time. When the leader is closed, navigates away or crashes, the browser gives the lock to the next page in the queue. The pages talk to each other through a `BroadcastChannel`. The following diagram shows a change that reaches two pages, and then the end of the leader.

```mermaid
sequenceDiagram
    participant Server
    participant Leader
    participant Browser
    participant Follower
    Leader->>Browser: asks for the lock and gets it
    Follower->>Browser: asks for the lock and waits
    Leader->>Server: opens the stream
    Leader->>Follower: tells that the stream is open
    Leader->>Server: asks for all that it shows
    Follower->>Server: asks for all that it shows
    Server-->>Leader: event sessions
    Leader->>Follower: passes the event on
    Leader->>Server: asks for the list again
    Follower->>Server: asks for the list again
    Leader->>Browser: is closed, so its lock is free
    Browser->>Follower: gives it the lock
    Follower->>Server: opens a stream and asks for all that it shows
```

`SharedLiveUpdates` holds these rules. It reaches the lock, the channel and the stream through ports, whose adapters stand in `live/browser/`, and it takes its waits as parameters. The rest of the app knows only the port `LiveUpdates`.

A page hears of the others only this way, with one exception: **a choice of the look reaches the other pages through the browser's event `storage`.** Only the adapter of the port `ThemeChoices` listens to it, which the linter holds. [Page for the settings](0024-page-for-the-settings.md#how-open-pages-follow) explains it.

### When the leader says nothing

A page can hold the lock and still be of no use, such as when the browser has frozen it. A follower that somebody sees therefore says hello to the leader: when it is loaded, when it becomes visible, when the browser goes on with it, and every 30 seconds. When it has heard nothing at all of a leader 2 seconds later, it takes the lock away and leads. The old leader learns of this once it runs again. It closes its stream, waits for the lock like any other page and asks for everything. What it knows of the stream is old by then, and it may have told the others so. It therefore says hello once more, and the answer of the new leader sets all pages right.

A new leader speaks before its stream is open, so that no second page takes the lock from it meanwhile. A page that nobody sees says no hello, because the browser slows its timers down and it would take a good leader for a silent one. The one exception is the hello of a page that the browser has taken the lock from, or whose waiting request for it the browser has dropped. The page takes nobody's place after it.

### When a page leaves and comes back

A browser can keep a page in its memory after the user has left it, and bring it back with "Back". Such a page would hold the lock without running. A page therefore steps down when it is left, and takes part again like a new one when it is brought back.

### When the stream breaks

The `EventSource` of a browser connects again by itself when a stream ends. It gives up when the server answers with an error, such as the status 503 for too many streams or for a server that is stopping, and it cannot tell the page which one it was. The leader then opens another stream 5 seconds later, whatever the reason was. When a page says hello meanwhile, the leader tries at once. A page that was just loaded comes from a server that runs, and would otherwise say that it is lost or has stopped.

### When the browser cannot share

A page that has no channel, because the browser lacks it or refuses it, or whose request for the lock ends with any error but one, has a stream of its own. Whatever the reason of the browser is, the page could otherwise neither lead nor count on a leader, and would get no events at all. The one exception is the `AbortError`, with which the browser ends a request that it dropped, or whose lock another page has taken. The lock works then, so the page asks for it again. Streams of their own work for up to five pages. The sixth takes the last connection: from then on no request of any page goes out, so the open pages keep old figures without a notice, the server cannot be stopped from them, and a further page does not load.

### Pages of another build

A page that stays open while claude-lens is updated runs the older code. The messages between pages are therefore checked like an answer of the server, and a page that does not understand one asks for everything. The name of the lock and the channel ends with a number, which a change of the messages has to raise. Pages of two builds then share nothing, and each build has a leader and a stream of its own. The test of the messages holds what they look like beside the number.

## What a page asks for

The start-up code connects the news with the [gate](0010-web-app.md#when-a-page-asks), through which every request goes:

| What the page hears | What it asks for, if it shows it |
| --- | --- |
| `sessions` with IDs | The list, because any change can move a session to another place, and the session on a page of its own, whichever sessions the event names. Its calls over time only if it is among them |
| `sessions` without IDs | The list, and the session on a page of its own, with its calls over time, also one that the server did not know before |
| `running` | The list, and the session on a page of its own, but not its calls over time, which say nothing of whether it runs |
| `reading` | The state of the reading |
| The stream has opened, or something cannot be understood or can have been missed | Everything |

**The page of a session asks again also when only other sessions have changed.** A [branch](0016-session-pages.md#a-branch) names the session that it was branched from, and that one can be saved later than the branch or get another title. The page could look into its last answer for the name of the original, but the news can come while the first answer is still on its way, and would then be missed. The list asks as often, and an answer about a session that has not changed [takes a few milliseconds](0013-session-api.md#what-it-costs).

A page that nobody sees asks for nothing, and asks for everything once it is seen. The data of an event is checked with a schema of the contract's type, as every answer is. No event concerns the [settings](0024-page-for-the-settings.md#when-it-asks), so only "everything" has them asked for again.

A request has no time limit of the page's own, because the first list of a large history [can take many seconds](0013-session-api.md#what-it-costs). A request whose server ends does not hang, because the browser ends it with an error.

## When the server is gone

A page is cut off from the server when the stream is lost or when the server was stopped. It then says so in a notice in the header, a line below the bar that stays in view while the page scrolls. What it showed stays, except for what holds only at this moment: no session is said to run, the [charts of a session](0016-session-pages.md#older-charts) say until when they hold, and nothing is said of what the reading does. While it is cut off, the page asks for nothing by itself. Its leader only goes on trying to open the stream. As soon as that works, the notice goes and every page asks for everything. Returning to a page, or pressing "Try again" in it, still asks at once.

**The stop.** The button that stops claude-lens stands in the header of every page. It shows an icon and, where the window has room, the word "Stop". Its name for a screen reader is "Stop claude-lens". It asks first, because a stop ends the reading for all pages. The question begins on "Keep running", so a key that is held too long stops nothing. When the server agrees, every page of the browser says that claude-lens has stopped, and not that it was lost. This holds until a stream opens again, also when another page leads by then. When the server does not agree or gives no answer, the question stays open and says so.

A page of another browser, or one whose server was stopped in another way, only sees that the stream is gone. Its notice therefore names both possibilities.

Both notices are short, because they stay in view and take room from the page. They name the command that starts the server again, `claude-lens start`, and show it as code. They leave out `--detached`, because an open page goes on in the same way after a start in the terminal and after one in the background. The command uses the port of the [settings](0006-database-and-configuration.md#the-settings), so the page goes on by itself only when its own address has that port. The notice of a page that has lost the stream says so, and the notice of a stop promises nothing about the page. After a start with `--port`, or when the setting has changed since, it goes on once the server is started with `--port` and the port in the address of the page.

## The state of the reading

The page says how far its figures can be trusted, as [the server tells it](0013-session-api.md#the-state-of-the-reading). It does so in two places: in a line that always shows, and in a panel that appears when there is something to explain.

**The line** stands in the footer of every page and says in a few words what the reading does, also when all is well. A filled dot stands before "Transcripts up to date", and a ring before everything else:

| What the line says | When |
| --- | --- |
| Transcripts up to date | The reading has caught up, whatever is wrong with single files |
| Reading transcripts | They are still being read |
| Reading paused | It is paused after an error |
| Reading stopped | It does not run |
| No transcripts folder | The folder is missing, and the reading looks for it |
| Reading not known | The first answer is still on its way, the last request failed, or the page is cut off |

A mistake in the app at this request also leaves the line at "Reading not known", because an error in the footer would take the whole app away. On the list and on the page of a session, the panel meets the same error, and the error page shows. On any other page, such as the one for an unknown address, nothing else tells of it.

**The panel** "State of the reading" stands above the list and above the facts of a single session. When the reading has caught up, the folder of the transcripts is there and nothing is wrong, it does not show. It also leaves out what the notice in the header or the page itself says already. It holds:

- **What the reading does.** One sentence says that the transcripts are still being read, that the reading is paused and why, or that it does not run. While the folder of the transcripts is missing, one sentence in the same place says so, and that claude-lens goes on looking for it. This is a state and no problem: it is not counted, and there is nothing to unfold. It stands in place of the sentence that the transcripts are still being read. A reading that is paused or does not run looks for nothing, so its own sentence stays.
- **What is wrong with files.** This stands only above the list, because it is about all sessions. One line each counts the transcripts that could not be saved in full, the problems with following the transcripts, and the problems with the small files about agents. It unfolds to the single items. When the server has cut a list, the page says how many it shows.
- **Whether the pages were told of every change.** When an error kept the server from telling them, one more line counts how often that happened since the server was started, and unfolds to the class, the code and the time of the last error, with its message where the server shows it. A page that was not told can show old figures although it is not cut off, until it asks again for another reason, such as when it is loaded anew. This line is the only sign of that, so the page of a single session has it too. It can come late itself: the server sends no event for an error that came up while it was telling of the reading.

The server names no path, so the page shows none. It names a session or an agent by its ID. A system that never tells of changes to files is no problem, so the page leaves this one out. When it names an error, it is counted.

A session that lacks something carries [a mark in the list](0016-session-pages.md#the-list-of-sessions) and on its own page. The server keeps this mark only in its memory, so it can be missing after a start until the reading meets the obstacle again. The text beside it promises nothing more.

## Where the texts and the look stand

The look is that of the picked draft, Instrument ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)), and the texts are provisional. They stand in `connection/wording.ts` and `reading/wording.ts`, and the look in the style sheets beside them. The look of the panel and of the buttons comes from the [topic `look`](0010-web-app.md#the-shared-pieces).

## How it is tested

The rules of the sharing have unit tests with a made-up browser of several pages, whose clock the test moves on. They hold that a page never has two requests for the lock. Stories run two and three such pages with the lock and the channel of the real Chromium and a made-up stream. Stories of the whole app send news, lose the connection and stop the server.

A story cannot hold several real pages or a real server. The [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) do, with the start-up code in `main.tsx` that connects the parts. Three pages of the built app share the real stream of the running server, and all of them hear its news, such as that a session has begun. They go on when their leader hangs, when it goes on after that and when it is closed, and also when the server is stopped and started again. The test also tells the leader, in place of the browser, that nobody sees it. When a session then ends, or the server is started again and a new stream opens, the other pages show what is new, and the leader asks for nothing until it is told that it is seen again.

These are not tested:

- a leader that crashes;
- a leader that the browser itself freezes. The test puts one that hangs in its place, because Chromium's headless shell cannot be told to freeze a page. The debugger of the browser holds this page: none of its code runs until the debugger lets go, while its stream stays open. What the browser does itself when it freezes a page, or goes on with it, does not happen;
- that the start-up code has a page that nobody sees say no hello to the leader. Only a unit test holds this rule, and it does not run the start-up code;
- that the start-up code has a page that is cut off ask for nothing by itself. Only unit tests hold this rule, and they do not run the start-up code;
- that the start-up code has a page say hello to the leader as soon as it is seen again. Only unit tests hold this rule too. The tests of the whole flow pass without it, because the hello every 30 seconds also finds a leader that says nothing, only later;
- the events `resume` and `pageshow` of a real browser, which only unit tests send;
- browsers other than Chromium.

A leader that crashes was tried by hand once, with eight pages in Chromium's headless shell and the built server.
