---
id: "0025"
title: Figures of a session
description: "How the server works out what the calls of a session have used: the ledger that holds each call with its price, how the sums and the series come from it, what is remembered and what a saving makes out of date, and what it costs."
createdAt: 2026-12-26T19:45:00Z
updatedAt: 2026-12-26T22:36:03Z
---

# Figures of a session

This document says how the server works out what the calls of a session have used. It was split from [Session API](0013-session-api.md), which says what the answers mean. The code stands in `packages/server/src/sessions/figures/`.

A price depends on the [catalog](0005-pricing.md#the-catalog), and the [history](0009-session-store.md) holds none, so the server prices the calls when figures are asked for. A figure therefore always follows the catalog that ships with the server.

## From the calls to an answer

Everything that is told about the calls of a session is worked out from one place, its **ledger**. It holds a few numbers for each call, the price among them. The following diagram shows who does what.

```mermaid
flowchart LR
    history[("History")] -->|"calls, in slices"| repository["CallRepository reads them"]
    repository --> ledgers["LedgerService prices them and keeps the ledger"]
    ledgers -->|"ledger"| usage["UsageCounter adds them up"]
    ledgers -->|"ledger"| series["SeriesCounter sorts them into buckets"]
    usage --> figures["FiguresService gives the answer"]
    series --> figures
    saving["SessionService saves"] -->|"what has changed"| figures
```

`FiguresService` is the way in. `OverviewService` asks it for the sums of a session, for the list and for the page of one session, and for a series. `SessionService` tells it what each saving changed. The two folders below it are `ledger/`, which reads the calls and holds them, and `remembering/`, which knows when something that was worked out no longer holds.

**The calls are read in slices of 2,000.** After each slice the server lets everything else run that waits for the thread, such as another request. It does the same after each 50,000 calls that it counts in a ledger. When every page that waits for an answer has gone, the work ends after its slice.

## The ledger

A call in the ledger has these values:

| Value | What it is for |
| --- | --- |
| The time of the answer | The bucket of the call in a series |
| The key of its agent | It tells whose call it is once the calls of all conversations stand in one order |
| The model | The models of a session, the one with the most calls first |
| The five kinds of token | The sums by kind |
| The BITE and the cost | Every sum, and the highest single call of a bucket. Both are 0 for a call without a price |
| What has no price | The counts of the calls without a price, by the property that the catalog lacks |
| Whether it is in doubt | The count of the calls in doubt |
| The web searches | Their sum. A transcript that does not say how many there were counts as none |

A ledger is never changed once it is made, so several answers can use the same one at the same time.

**The calls are kept by conversation.** The main conversation is one, each agent is one, and so is [the unknown agent](0009-session-store.md#whose-a-row-is). In each, the calls stand in the order of time, which is how the index of the history gives them. Because of this order, the server can take over a whole conversation from the last ledger, and a series can leave a conversation at the first call after its end.

**The sums go from one conversation to the next**, in the order of their keys, and not in the order of time. A BITE is no whole number, and the last digits of a sum of such numbers depend on the order in which they are added. With one fixed order, the same history always gives the same answer to the last digit.

**The ledger can put all calls of a session into one order of time**, which no index of the history gives. Calls of the same time then stand in the order of their conversations. No answer needs this order yet.

## What is remembered

Two things are remembered: the sums of the 500 sessions that were asked for last, and the ledgers that were asked for last, as many as hold 500,000 calls together. A ledger without calls takes the room of one call, so that these do not pile up without end. The sums are small, so the list stays quick also when it shows more sessions than there is room for ledgers. A series is worked out from the ledger each time and not remembered.

A session with more than 500,000 calls gets a ledger that is used once and let go. It pushes no other one out. Its sums are remembered like any others, but each series of it reads all of its calls.

### When something is saved

Each session has a **counter**, which `SessionChanges` keeps. It is the only thing that tells whether the sums and the ledger of a session still hold:

- **`SessionService` raises the counter in the same call that saves.** It does so for every session that the section names, and tells which conversations the section names.
- **What is worked out gets the count from its start.** It is given to those who ask later only while the counter still shows that count. Something that is saved between two slices could be half in it.
- **Whoever asks at the same time shares one computation**, but only while the counter shows the count that it began with. Later askers wait for a second one, which starts after the first. A session never has more than one that runs and one that waits.

A ledger that no longer holds is where the next one begins. The counter also keeps the count of the last change of each conversation. The next ledger takes over every conversation that has not changed since the last one was begun, and reads the others again. For now it reads each of them as a whole. A saving that names no conversation, such as one of a title, lets it take over all of them. So does a saving that fails, because it changes nothing and raises no counter.

**With each conversation that a section names, the unknown agent of the session counts as changed too.** A call of the unknown agent [goes over](0009-session-store.md#whose-a-row-is) to its real agent when a later row names it. Such a saving changes two conversations, and the section names only one. Most sessions have no call of the unknown agent, and then reading it again costs nothing.

**What is taken over is right only as long as every change is reported.** Whatever changes or moves a call has to name its conversation in the change that it reports, and for a move also the conversation that the call leaves. Whatever empties or replaces the history while the server runs has to drop all ledgers and sums. Nothing does so today. A mistake in this shows wrong figures until the ledger is pushed out or the server starts again.

The following diagram shows a saving that comes while a ledger is being made.

```mermaid
sequenceDiagram
    participant First as First page
    participant Figures as FiguresService
    participant Saving as SessionService
    participant Second as Second page
    First->>Figures: asks for the sums
    Figures->>Figures: reads and prices the first slice
    Saving->>Figures: has saved calls of one agent, raises the counter
    Second->>Figures: asks for the sums
    Figures->>Figures: reads and prices the other slices
    Figures-->>First: gives the sums, which no longer hold
    Figures->>Figures: reads that agent again and takes over the rest
    Figures-->>Second: gives the new sums and remembers them
```

A page that asks at the moment when the last other page leaves gets a computation of its own, and never the failure of the one that stops.

## What it costs

The measurements come from a made-up session, a fifth of whose calls are in its main conversation. The rest is spread evenly over its agents. The routes were asked within one process, on a computer that was busy with other work. "Before" is the server without a ledger, which read all calls for each answer.

| What was asked | 50,000 calls, 1,000 agents | The same, before | 450,000 calls, 3,000 agents | The same, before |
| --- | --- | --- | --- | --- |
| A series, for the first time | 0.5 to 0.6 s | 0.5 to 0.7 s | 4.0 s | 4.2 s |
| A series, once the ledger is there | 17 to 32 ms | 0.5 s | 56 ms | 4.2 s |
| The session and its series, after a saving in a small agent | 15 to 22 ms | 0.8 to 1.0 s | 0.1 s | 7.6 s |
| The session and its series, after a saving in the main conversation | 0.1 s | 0.9 to 1.0 s | 1.0 s | 8.0 s |

This follows from it:

- **A watched session costs what its changed conversation costs.** Each [event](0013-session-api.md#the-events) that names a session makes a page ask for the session and for its series. The first of the two reads the calls of the conversations that changed, and the second reads none. A second page that shows the same session does not make the server go through the calls again.
- **A long main conversation is still read as a whole** at each saving that names it.
- **A session above the limit is as slow as without a ledger.** One with 2 million calls takes about 20 seconds for each answer that is not remembered. A series that ends early is even slower than without one, because the whole session is read for it and not only the calls up to its end: in one trial it took 16 seconds instead of 8.
- **Above the limit, the memory grows with the session.** While the ledger of 2 million calls was made, the server took up to 600 MB, against 260 MB without a ledger. One of 11 million calls took about 2.1 GB of heap. With around 10 million calls in one session the server can run out of memory, and sooner where the limit of the heap is lower. Should sessions of millions of calls appear, a ledger can hold its entries in columns of numbers. In a trial these took 49 bytes a call. They are not built.
- **A series that ends early is slower when it is the first thing asked of a session**, also below the limit, because the whole ledger is made for it. For 50,000 calls it took 0.63 s, against 0.09 s without a ledger. No page asks for such a series.
- **A call takes 185 to 195 bytes in a ledger whose conversations have 50 calls or more.** With five calls in each conversation it takes 255 bytes, and with a single one 570. All remembered ledgers together therefore take about 100 MB at the limit, and 220 to 285 MB if every agent has made only one call. The list of sessions alone can fill the limit, so this is the usual state with a large history. A ledger that is being made comes on top.
- **The counters are never let go.** `SessionChanges` keeps a number for each conversation that was saved since the start of the server, which takes about 100 bytes.
- **The first answer after a start reads everything.** Nothing of a ledger is stored.

## How it is tested

One integration test holds the exact bytes of the answers about a made-up session and its branch. The session has agents, a rewind, calls that were read from copies, calls in doubt, calls without a price, web searches and calls of the unknown agent. The test fails when the calls of a ledger that was made from the start are added up in another order. A second test over the same history saves three more times: an old call with other values, a new call of an agent, and a call that goes over from the unknown agent. After each saving it compares the bytes of the sums and of a series with those of a service that remembers nothing. It fails when conversations that were taken over stand in another place, or when the unknown agent is not read again.

Other integration tests save through the `SessionService` and count which calls are read again: after a saving in one conversation, after one between two slices, after one in which a call goes over from the unknown agent, and after one that names no conversation. They also hold that a session above the limit is answered rightly and pushes nothing out, and that the ledger that nobody asked for the longest goes first. A test reads SQLite's plan for the calls of a conversation.

The counter, the order of saving and asking, and the counting have unit tests without a database. One of them fills the limit of 500,000 calls with made-up ones, and the others set a smaller limit. No test measures time.
