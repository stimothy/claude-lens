---
id: "0016"
title: Session pages
description: "What the pages of the web app show of the sessions, what they say of what is not known, and what they do when the server gives no answer."
createdAt: 2026-12-25T05:44:33Z
updatedAt: 2026-12-26T22:04:56Z
---

# Session pages

The topic `sessions` of the [web app](0010-web-app.md) holds two pages: the list of the sessions, and the page behind each entry, which shows what is known of one session. The code of each stands in a folder of its own, `list/` and `details/`. The title, the cost and the BITE, the reasons to doubt them, the marks for a session that runs and for one of which something is missing, and the notices when the server gives no answer are each made in one place beside these folders, so that a session never says one thing in the list and another on its page. A third page, of the topic `figures`, says [what the two figures mean](#what-the-two-figures-mean).

## What the two figures mean

BITE is a word that nobody knows from elsewhere, and somebody with a subscription could take the cost for money that was paid. A page of its own at the address `/figures`, "What BITE and Cost mean", therefore says:

- how [BITE](0005-pricing.md#bite-and-cost) weights the tokens;
- that the cost follows the prices of the API, leaves out the charge for web searches and is only an estimate for somebody with a subscription;
- which calls count: a session that was branched in Claude Code shows only the calls that were made in it, and after a rewind the calls of the turns that were rewound away still count;
- what the sign ≥ before a figure says.

Every page that shows the two figures links to it and holds none of these texts itself. Only the page of a [branch](#a-branch) says in one sentence of its own which calls count. The link stands in the head of a panel, that of the list and that of the facts of a session. It is not on the names of the figures, because in a table such a link would look like one that sorts the column.

The page asks the server for nothing. It belongs to the topic `figures` and not to `sessions`, because the figures mean the same wherever they are shown, also on a later page that is about no single session. Its code stands in `figures/meaning/`.

## The list of sessions

The first page lists the sessions in a panel, the one that was active last at the top. The heading of the panel says so. A row shows the title, which leads to the page of the session, the project, the cost and the BITE, the models, the start and the last activity, whether the session runs now, and whether something of it is missing. It holds nothing else of a session. The project is the whole path of its folder, because two projects can share the last part of it. The BITE has all its digits, so that two sessions can be compared to the last one. The start and the last activity are a date with a time and not "2 hours ago", which would be wrong as soon as the page stands open for a while.

**The list has two forms, with the same facts in both.** Where it has at least 60rem of room, it is a table in which the figures of the sessions stand below each other. Where it has less, each session is a block: the title takes a line of its own with the project and the models below it, and every figure stands beside its name, because the heads of the columns are gone. In a narrow block a figure stands at the end of its half or of its line. From 36rem on it would be far from its name there, so it follows the name instead. Cost and BITE share a line as long as each fits into its half, and one that does not takes a line alone. With a text size of 24 pixels, a window 1200 pixels wide holds 50rem and so shows blocks. A screen reader gets a table in both forms, for the same reason as with [that of the tokens](#the-page-of-a-session).

The 60rem are what the table needs in the [wide font of the component tests](0018-stories-and-component-tests.md#a-wide-font) for a sure cost of thousands of dollars and a sure BITE of hundreds of millions. With the sign ≥ before them, such figures still fit in the font of the app, but not in the wide one. A title and a path break anywhere, so beside a long figure the browser would squeeze their column to a few letters. The title and the models therefore each keep a least width.

**What is not known is said**, and never shown as 0 or as an empty text. A session without a title is named by the first 8 characters of its ID, and a model without a name by its own ID. A project whose folder is not known is an "Unknown project", also when the server tells of a folder that is an empty text. When some calls have no known price, or have a usage that is not fully understood, the cost and the BITE are only least ones: they are rounded down and have the sign ≥ before them, which a screen reader reads as "at least". When no call has a price, both figures are "Unknown". The server leaves the charge for web searches out of the cost. The cost of a session that made any is therefore a least one too, unless it is "Unknown". The BITE counts only tokens, so searches change nothing about it. Models that share a name, as an ID with a date and the same one without it do, are named once. Before the first call the list says "No model yet" and not only "None yet", because a block shows no name before the models. A session whose running state the server does not know says so in words. When the server knows that [a session is incomplete](0013-session-api.md#in-the-list), both figures are least ones unless they are "Unknown", and the word "Incomplete" stands beside the title.

**The word "Incomplete" is a button.** It opens a sentence that says that a part could not be read or saved, so its figures can be too low. A word that explains itself only under the pointer would leave out the keyboard, a finger and a screen reader. The sentence is a native `popover`, like the menu of the theme, so Escape, a press elsewhere and the [focus moving elsewhere](0010-web-app.md#the-shared-pieces) close it. The other reasons why a figure is a least one stand only on the page of the session, which has the room for sentences. The list says with the sign that there is one.

**A least cost below a cent gets as many digits as it needs to differ from zero**, such as "≥ $0.004", here, among the facts and above the charts. "≥ $0.00" would say nothing. A sure cost below a cent reads "< $0.01".

**The list is shown in parts of 50.** "Older sessions" leads to the next part. Its address holds the place that the server gave, as in `/?before=...`, so "Back" and loading the page anew keep the part. An answer holds each session once, and only one answer is shown at a time, so no session can stand in the list twice. That a session can move between two parts [belongs to the order](0013-session-api.md#in-the-list), and the part that is shown is always asked for as a whole.

**The list updates by itself.** Whenever the server tells of a change, the page asks again for the part that it shows, as [Live updates](0015-live-updates.md) explains. Above the list, it says [what there is to know of the reading](0015-live-updates.md#the-state-of-the-reading), and the footer of every page says in short how it goes.

When a request brings no list, the page says why. The sessions that it showed before stay, but not what is only true at the moment of an answer: every session says that it is not known whether it runs, and an empty list no longer says that there are no sessions yet and that they appear by themselves. This holds until a request brings a list again. A page that is cut off from the server has no failed request, and differs in two things: it says that it is not known whether a session runs only until the stream opens again, and an empty list keeps its words. The reasons are:

| What happened | What the page says and offers | Whether it asks again by itself |
| --- | --- | --- |
| The server gives no answer, but the stream of events is open | That what it shows can be out of date | Every 5 seconds |
| The page is [cut off from the server](0015-live-updates.md#when-the-server-is-gone) | Nothing of its own, because the notice in the header says it. It is not known whether a session runs, until the stream opens again | Once the stream opens again |
| The history cannot be read, status 503 | That it tries again by itself | Every 5 seconds |
| The server failed, status 500 | That the server wrote the error to its output, with a button to try again | Only when the page is seen again or the stream opens again, because each attempt fails and is logged once more |
| The address names no place, status 400 | A link to the newest sessions | When the page is seen again, the stream opens again or the server tells of a change |
| Any other status, or an answer of another shape | That page and server do not fit together, with a link that loads the page anew | When the page is seen again, the stream opens again or the server tells of a change |

An error that is none of these is a mistake in the app. It reaches the error page of the frame, and the browser's console holds it.

While the page waits for a newer answer and nothing has failed, the older one is shown as it is. After the stream has opened again, a session can therefore still say "Running" although it has ended meanwhile, until the new answer comes. The same holds on the page of a session.

## The page of a session

The address `/sessions/:id` holds the ID that Claude Code gave the session. The page can be loaded from there directly. Its heading is the title of the session, named as in the list when there is none, and beside it stands whether the session runs now. No link on the page leads to the list: the way back is the name of the tool in the header, or "Back" of the browser.

Below the heading stand three panels:

- **Facts** holds what is known of the session, a line for each fact with its name at the start and the fact at the end, and below them the reasons to doubt the figures.
- **Over time** shows [how the BITE and the cost grew](#how-a-session-grew), as two charts and a table.
- **Tokens** is a table of the tokens by kind with every digit, for all calls and for the last call of the main conversation.

**The facts stand at the side and the rest beside them** where the page has at least 54rem of room, which is a window 896 pixels wide at the usual size of text. Where it has less, they stand above the rest and take its whole width. They are then in two columns where there is room for them, because a fact would otherwise stand far from its name. The place goes by the size of the text too, so with a text of 24 pixels the facts of a window 1200 pixels wide stand above the rest.

**The whole page fits a window of 1200 by 900 pixels** at the usual size of text, with both charts and with a line below each that says why it is dashed. [The charts are as low as that takes](0010-web-app.md#charts). A story holds it. The page is higher when the panel on the state of the reading or a notice shows, when the title or a reason to doubt a chart takes two lines, when many reasons to doubt the figures or a long path make the facts higher than the rest, and once the table of the charts is unfolded.

These are the facts, from the top:

- the cost and the BITE, written as in the list and a little larger than the rest, because they matter most;
- **the context at the last call**, which is how many tokens the model read for the last call of the main conversation;
- the number of API calls and the number of agents that the session has started;
- the start, the last activity and **the time between the two**. Pauses are in it, and it is not the time that the session worked. While a session runs it does not tick, but follows the last activity. It is written with its largest unit and the next smaller one, such as "2 hr 53 min", and rounded down;
- the models;
- the folder of the project and the whole session ID;
- for a branch, [the session that it was branched from](#a-branch).

One sentence each gives the reasons to doubt the figures. Calls without a known price and calls whose usage is not fully understood each have a sentence with their number, and one call can count in both. The one on web searches says how many are not in the cost.

**What is not known is said** as in the list. When the start is not known, neither is the time from there to the last activity. While the main conversation has made no call, the context reads "None yet", and the table of the tokens has no column for the last call. This page also says more about two doubts:

- **Calls without a price.** The sentence about them names what [the price list](0005-pricing.md#what-is-reported) does not know, such as the model or the speed, each with the number of its calls.
- **Rows that were not understood.** A sentence says how many rows of the transcripts these are, and that a figure can be too low if a call is among them. The figures do not become least ones because of it. The list does not learn of these rows, so the two pages would otherwise differ, and nobody knows how many of the rows are calls.

**The page updates by itself**, as [Live updates](0015-live-updates.md#what-a-page-asks-for) explains. It asks for the session when it is shown, when an event says that something of any session changed, and when one says that other sessions run than before. It asks for its calls over time when it is shown and when an event names the session or names none. The list is not asked for meanwhile, but on the way back. Above the panels, the page says [what the reading does and whether a change was not told](0015-live-updates.md#the-state-of-the-reading). It leaves out what is wrong with files, which is about all sessions.

When a request brings no session, the page mostly does the same as the list. It says why, keeps what it showed except whether the session runs and [what the charts say of now](#older-charts), and asks again in the same cases. One case is different: **a session that the server does not know**, status 404. The page then says so and shows nothing of an older answer, because that would no longer be true. This is no failure. An event can name a session before the history has it, and a session that was only just begun appears by itself, because the page asks again at the next event that can be about it. When a later request fails, the page says only why, because nobody knows then whether the server still does not know the session.

**The tab of the browser is named by the first 8 characters of the session ID** and never by the title, also while the page waits. A browser keeps the names of tabs in its history, and may copy that to the servers of its maker when the user has it synchronize. A title says what a session was about.

The router reads the characters `%2F` in an ID as a slash. A session whose own ID holds them therefore has no page: its link leads to the session that has a slash in their place, or to none. The IDs of Claude Code hold no such characters.

A session whose ID is `.` or `..` has no page either, because these mean a place in an address and no name there. A link to it would lead to the list or to the first page, and encoding the dots does not help, because a browser reads `%2E` as a dot before it resolves the address. The list and the line "Branched from" therefore show the name of such a session without a link. Only a transcript that was made by hand can have such an ID.

A title, a folder, an ID and the names of the models can be longer than a narrow window, and break anywhere. A number never does, because it would look like two. A fact that does not fit beside its name stands on the lines below it, still at the end. Where a large text in a narrow window leaves the page less than 14rem, the cost and the BITE are no larger than the other facts, so that a BITE of 13 digits still fits.

The table of the tokens therefore has two forms. Where it has at least 22rem of room, which is 352 pixels at the usual size of text, a kind and its numbers stand on one line. Where it has less, the kind takes a line of its own and its numbers stand below it, each at the end of its half of the table. The heads of the columns do the same, so each number stands below its own head. Its panel leaves the table 22rem in a window of about 25rem, and a scroll bar that takes room makes that window wider by its own width. No test holds this width of the window. A screen reader gets the same rows and cells in both forms, because every part of the table names its role.

What fits into the narrow form depends neither on the font nor on a count of digits. A half includes the small gap before its number. A number that is longer than its half shares its line with no other, however short that one is. The number for all calls then stands on the first line at the left, and ends a little past its head. The number for the last call stands on the line below and still ends below its own head. Nothing passes the edge as long as the longest number fits onto a line alone. In a window 320 pixels wide, two numbers of 11 digits still share a line in the [wide font of the component tests](0018-stories-and-component-tests.md#a-wide-font).

The form on one line has no such rule, because it needs room for a word and two numbers. With exactly 22rem of room and in the wide font, two numbers of 11 digits stay inside the window but take more than two thirds of the table's room. Longer ones could pass the edge there.

### A branch

A session that was branched from another one shows [only the calls that were made in it](0021-copies-of-a-transcript.md#what-a-branch-says-of-itself). Somebody who does not know that it is a branch sees fewer calls than the conversation had that they remember, and could take that for a fault. The last of the facts therefore reads "Branched from". It names the original as the list does, by its title or by the first 8 characters of its ID, and leads to its page, unless its ID [is a dot or two](#the-page-of-a-session). When the history [does not have the original](0021-copies-of-a-transcript.md#what-a-branch-says-of-itself), its whole ID stands there without a link. Once the original is saved, the link appears [by itself](0015-live-updates.md#what-a-page-asks-for), and so does a new title of it.

Below it stands "Only the calls that were made in this session count here." with the link "Which calls count" to the [page of meanings](#what-the-two-figures-mean), which says where the other calls count. The sentence is no reason to doubt the figures, so it has the color of a text that matters less and not that of a warning. A session that is no branch shows nothing of this, and the list does not mark a branch.

### How a session grew

Two charts show how the BITE and the cost grew from the first call to the last one, over the same stretch of time. They stand below each other and not in one, because their amounts have nothing in common. For a session with one model the two lines look nearly alike. They differ once models of different prices take part. The [topic `charts`](0010-web-app.md#charts) says how they are drawn.

**A total that can have been higher is dashed**, and says "at least" above its chart. A sentence below the chart gives every reason that holds:

- Calls up to there have no sure price. The line is dashed from the first of them on.
- A part of the session is missing. Nobody knows which, so the whole line is dashed.
- The charge for web searches is not known. The server does not tell when they were made, so the whole line is dashed. This holds for the cost alone.
- The charts know of more calls than the last answer for the session, which alone tells of web searches. The line of the cost is dashed from the first call on that this answer does not count, and becomes solid again once an answer for the session counts them all. The charts [wait for an answer that is on its way](#two-answers-in-step), so this shows only after that request has failed, when its answer still does not count all calls, or when it is the first answer for the calls. When web searches are known already, the reason before this one says it.

**The same as a table.** Below the charts, the same figures can be unfolded as a table, for whoever cannot see the charts or wants to read an amount. It has a row for every stretch of time that the server gives, up to 500, so it says all that the charts show. The line that unfolds it is reached with the Tab key and names what it opens, such as "The same as a table, 112 rows". It begins folded, and its rows are made only once it is unfolded: a session that is watched would otherwise make hundreds of them anew at every event. In the component tests, 500 rows took between 30 and 80 milliseconds.

A stretch without a call has no row. Each row says until when its totals hold, which is at most a 500th of the session after its last call, how many calls it has, and both totals up to there. The lines of the charts rise at the same moments. The times have seconds when two rows would otherwise read the same, and in an hour that comes twice because the clocks go back, they name the time zone. Two rows read the same time only when their stretches end within the same second, as in a session of a few minutes.

A cost in the table has its cents, like every other amount of money on the page. Where costs differ but have the same cents, as at the start of a session, these get as many further digits as tell them apart, and enough that none reads as nothing. A single cost below a cent reads [as everywhere else](#the-list-of-sessions), but with the words "at least" in place of the sign, because it stands among words here and above the charts. The BITE has every digit, because rows this close to each other would read the same with fewer. A total that is only a least one is rounded down, so that it never says too much. Its whole column is then rounded down with it, because the total would otherwise seem to fall where the doubt begins. This table has two forms for the same reason as [that of the tokens](#the-page-of-a-session): where it has less than 30rem of room, the time and the calls stand on one line and both totals below them, each below its own head. A total that is longer than its half takes a line of its own.

The page asks for the calls over time once it knows the session, and not together with it. The charts need to know whether a part is missing and whether there were web searches, and the facts of a large session show sooner when nothing else is worked out beside them. Until the answer is there, the charts and the line below them keep their space, so the panel of the tokens does not move down, also with a large text. In a narrow window with a large text it can move up by one line. The number of rows of the table is known only with the answer, and can have fewer digits than the number of calls, at most 500, that the room was kept for. The server gathers the calls into at most 500 stretches, which is about what a wide window can show.

#### Two answers in step

An event about a running session makes the page ask for the session and for its calls over time, and either answer can come first. When the calls come first and the session does not count all of them yet, the charts and the table stay as they are while the request for the session is on its way. They change once its answer is there, together with the facts. Otherwise the doubt about the newest calls would come and go at every event, move what stands below the charts and round the figures in the table down for a moment.

What is shown never goes back: charts that already show calls which the session does not count stay while the next answer is on its way. A sentence in place of the charts, such as that there is only one call so far, waits for the session in the same way. An answer for the calls is shown at once only when there is nothing before it that could stay, as with the first one. When the request for the session fails, the charts take the newer calls with their doubt. A new attempt is waited for like any other request.

#### In place of the charts

When there are no charts, the page says why:

| What holds | What the page says and offers |
| --- | --- |
| The session has made no call | That there is nothing to draw yet |
| It has made one call | That there is no growth to draw |
| No call has a known price | That there is nothing to draw, because a line at 0 would say that the calls cost nothing |
| The first and the last call were answered in the same second, by the moments themselves and not by how they are written | That there is no growth to draw |
| The server knows the session but does not find its calls | That it did not find them. The page asks once more for the session as a whole, because it can be gone |
| The request failed | Why, as for the session itself. [Charts that were there before](#older-charts) stay |

When the last request for the session as a whole has failed too, only the notice at the top says so, and its button "Try again" asks for both. After any failure and while the page is cut off from the server, none of the sentences above is said any longer, because each held only at the moment of an answer. On a page that is cut off, nothing stands in their place, because the notice in the header gives the reason.

#### Older charts

Charts stay when a later request fails or when the page is cut off from the server, because what they show has happened. Nothing around them speaks of now any longer:

- **Above each chart** stands the time of the last call that is drawn in place of "so far", such as "Cost until 12:58 PM: $9.36". The name that a screen reader reads out leaves "so far" out too. This holds after a failed request for the calls over time, after one for the session as a whole, because the charts take some of their doubts from the session, and while the page is cut off, when it asks for nothing.
- **The notice** adds to its reason that the charts below are from an earlier answer, whatever the failure is. On a page that is cut off from the server it says only this, whether a request has failed or not, because the notice in the header gives the reason. When the request for the session has failed as well, the notice at the top stays the only one.
- **The table** keeps its heads "BITE so far" and "Cost so far". Each row names the time that its totals reach to, so it is true at any time.

The time is written like those of the table, from the first and the last moment of the chart: with the day when these are on different days, with the year when they are a year or more apart, and with the seconds when they share a minute. In an hour that comes twice because the clocks go back, it also names the time zone. "So far" stands only while the page is not cut off and the last request for each of the two has brought an answer.

A failed request for the calls over time does not change what the facts say, also not that the session runs. They follow the request for the session alone, and their answer can be the newer one. After a failed request for the session alone, newer answers for the charts are still drawn, so they can go on growing. The cost of the calls that came since is [dashed](#how-a-session-grew), because nothing is known of their web searches. Whether a part of the session is missing is known only as of the last answer for it, so a part that was lost since does not show. The charts say until when they hold then, and the notice at the top says why nothing newer is known of the session.

While a newer answer for the charts is only on its way, the amount above a chart can differ from the same figure among the facts for a moment, just as a session can still say "Running" for a moment. The charts can be behind in the same way while they [wait for the session](#two-answers-in-step). They keep "so far" meanwhile, because nothing has failed.

## Where the look stands

All three pages have the layout of the picked draft, Instrument ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)), with one difference: the draft shows the BITE and the cost in one chart with two axes, and the page has the two charts that the Commander asked for. Each part stands in one place: the box of a failed request and the panel in the topic `look`, a row of the list and its two forms in `list/table-of-sessions.tsx` and the style sheet beside it, the marks beside a title in `session-marks.tsx`, the page of meanings in `figures/meaning/`, the place of the three panels of a session in `details/details-of-session.tsx` and the style sheet beside it, its facts with the line of a branch in `details/facts-of-session.tsx`, its tokens in `details/table-of-tokens.tsx`, its growth in `details/over-time/`, what the tables have in common and the button "Try again" in the [topic `look`](0010-web-app.md#the-shared-pieces), the charts in `charts/totals-over-time.tsx`, the facts and the sign ≥ in `session-facts.tsx`, every text in `wording.ts`, the size of a part of the list in `list/list-of-sessions.tsx`, and the formats in `figures/formats.ts`. Amounts and times follow the language and the time zone of the browser. The texts of the app are English.
