---
id: "0024"
title: Page for the settings
description: "What the page for the settings shows and sets, how a choice of the look is kept and reaches the other open pages, what the page says of the settings file of Claude Code, and when it asks for that."
createdAt: 2026-12-26T15:51:49Z
updatedAt: 2026-12-26T18:59:17Z
---

# Page for the settings

The page has the address `/settings`, and a link in the [header](0023-frame-of-the-web-app.md#the-header-and-the-footer) leads to it. The code is the topic `settings` in `packages/web/src/settings/`, the last one in the order of topics, because no other imports it. The page has three parts:

| Part | What it shows | What it sets | Where it comes from |
| --- | --- | --- | --- |
| Look | The theme and the color vision, with a sample of the colors | Both, at once | The browser |
| History | How large the history is, as one size, and that it lies in `.claude-lens` in the home folder | Nothing | The server |
| Context and auto-compact | For each model its context window, the auto-compact window that applies, what sets it, and what became of it | Nothing | The server, from the [settings of Claude Code](0020-settings-of-claude-code.md) and the [catalog of models](0005-pricing.md#the-catalog) |

**The look is all that can be set.** A wish to change something else on the page needs a route that changes something, and the tool so far never writes a [setting](0006-database-and-configuration.md#the-settings).

Every text of the page stands in [wording.ts](../../packages/web/src/settings/wording.ts), except for the names of the look and of its choices. These come from [theme-labels.ts](../../packages/web/src/theme/theme-labels.ts), so the page and the menu in the header call each choice the same. In a window narrower than 56rem, the parts stand below each other. The table takes a form with two lines for each model in a place narrower than 34rem, and its head takes the same two lines.

**The history has one size,** that of the database and of its [write-ahead log](0020-settings-of-claude-code.md#what-the-route-answers) together. The page names no log, because "log" is what the command line calls the file `server.log`, and a user who deletes the write-ahead log can lose what was saved last. When one of the two sizes is not known, their sum is not known either.

## The look

The choices stand in two places, as in the draft that the Commander picked ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)). The menu in the header is there on every page, and the page for the settings shows all choices side by side, with a sample of what they do. The sample holds the four colors of states and links and, with a caption, the five of the lines of the charts. It takes them from the theme, so it shows the set that is chosen.

**The root element of the page holds what is shown,** in the two [attributes](0010-web-app.md#the-theme) `data-theme` and `data-color-vision`, and nothing else does. The hook `useThemeChoice` of the topic `theme` watches them. The menu and the page both use it, so they show the same choice, whoever made it.

### How the choice is kept

A choice changes the attributes at once and is kept for the next visit. It is kept through the port `ThemeChoices`, for which the start-up code picks the adapter `LocalStorageThemeChoices`. That one uses the browser's `localStorage`, under the names `claude-lens.theme` and `claude-lens.color-vision`. A stored value that the app does not know counts as no choice. The port saves the theme and the color set apart, and the adapter writes only the one that changed. A choice in one tab of the browser therefore never takes back one that was made in another, even when both save at the same moment.

The browser keeps such a choice for one address, and the browser alone keeps it ([D0139](../decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)). The server learns nothing of it. When the tool runs on another port, the choice starts anew, so it never lasts for a server that is started with `--port 0`. Another browser has a choice of its own, also the default browser of the system when the tool opens the page there. A browser can drop what it keeps: in a private window, when it is set to clear on quit, and possibly after some days without a visit, which nobody has checked for this address. A setting that the server has to know cannot be kept this way, and the place of the look is weighed again when the first one is built.

A browser can refuse its storage and throw an error. The app still works: it starts in the theme of the system, and a choice shows at once but is gone on the next visit. The error appears in the browser's console.

### How open pages follow

A choice in one page shows at once in every other page of the browser that is open at the same address. The following diagram shows how.

```mermaid
sequenceDiagram
    actor User
    participant First as Page with the choice
    participant Browser
    participant Other as Another open page
    User->>First: chooses the dark theme
    First->>First: shows it
    First->>Browser: writes it to the storage
    Browser->>Other: sends the event storage
    Other->>Browser: reads what is stored now
    Other->>Other: shows it
```

The browser sends the event `storage` to every page of an address but the one that wrote. `LocalStorageThemeChoices` listens to it, behind the method `onChangeElsewhere` of the port. **This is the one exception to the rule that a page hears of the others only through [the port `LiveUpdates`](0015-live-updates.md#one-stream-for-all-pages).** It is an exception because the browser already does the whole work, and because a page follows the look also when it has no channel. The linter refuses the name of the event, and that of the property for its listener, in every other file of `packages/web`. This stops an accident and not an author who means to get around it, like [its other rules on the ways out of a page](0010-web-app.md#the-ways-out-of-a-page). Nothing but the two choices may be passed on this way.

Two more things keep a page from missing a choice:

- The [first script](0010-web-app.md#the-first-script) begins to listen before it reads the storage. A choice that is made elsewhere while the app still loads therefore arrives too.
- A page that the browser keeps in its memory after the user has left it gets no such event. When "Back" brings it back, it reads the storage once more.

## Context and auto-compact

The page shows what the route [`GET /api/settings`](0020-settings-of-claude-code.md#what-the-route-answers) tells and works out nothing of its own. Both windows are in tokens, which their heads say. Below the source of a window, a row has a line for each of the following that holds:

- **The window is another one than was set.** Claude Code cuts a window to the context window of the model, and raises one that is too small. Without the line, a setting of 300,000 would stand beside a window of 200,000 with nothing that says why.
- **The default without settings is another one than the window that applies.** This does not depend on the source: a percentage, or long context windows that are turned off, change the default itself. The words are "Default without settings", because it is what holds when the file sets nothing at all, and another setting can keep the model from ever having it. With long context windows turned off, a row can show a context window of 200,000 above a default of 400,000. A default that nobody knows is called not known.
- **A percentage is set.** The line says whether [it applies to the model](0020-settings-of-claude-code.md#when-the-percentage-applies), or that this is not known.

Below the table stands on which day the defaults were read and, when a model is listed with `[1m]`, what that means.

**What the page says of the settings file** depends on what became of reading it:

| What the server says | What the page says | The windows in the table |
| --- | --- | --- |
| `read` | Nothing, or how many variables have a value that is not understood | Those by the settings |
| `missing` | That there is no file in `.claude` in the home folder | The defaults |
| `notJson`, `otherShape` | That Claude Code uses nothing of the file, and why | The defaults |
| `unreadable` | That the file could not be read | Not known, with the defaults below |
| `doubtful` | That Claude Code can refuse the whole file, for a value that is not understood or for a byte order mark, and that only the defaults are shown | Not known, with the defaults below |

The answer counts the values that are not understood and says nothing of a byte order mark. A doubtful file without such a value therefore has the mark. One with such a value can have it too, so the text then names both reasons.

Each of these but a missing file is a warning, with the icon of one beside its words. A missing file is how Claude Code begins.

Further sentences appear only when the settings hold what they are about: what turns auto-compact off, that long context windows are turned off, the percentage, the assumed context window, and how many models of the file claude-lens does not know. **No sentence says what another setting undoes:**

- While auto-compact is turned off, the page says nothing of when Claude Code compacts, neither the percentage nor that it is a little before a window is full. With a percentage, only the percentage is told.
- The assumed context window is told as "at most", because turning off the long context windows can cut it down.

The sentence on the percentage says at which part of the window Claude Code compacts, and leaves it to each row whether that holds there. The page works out no moment from it. The two windows of a row do not tell it either: for Opus 4.6 both are 200,000, and the percentage applies there all the same.

**The page does not claim more than it knows.** Its part is headed "By your settings of Claude Code". One sentence below the table says where the tool looks and names [what can lead to another window](0020-settings-of-claude-code.md#what-the-route-cannot-know). A second one says that Claude Code compacts a little before a window is full. It is left out when a setting says otherwise, and also while it is not known what the file sets, because the file is in doubt or could not be read. A third names the models that the documentation of Claude Code does not mention, because the context window there can be smaller than the one shown. No text of the settings file is ever shown, and no path beyond the two fixed names of folders.

## When it asks

The page asks through the [gate](0010-web-app.md#when-a-page-asks), like every other: when it begins to be shown, and with everything else when it is seen again or when the live updates have been away. No [event](0013-session-api.md#the-events) tells of a change of the settings file or of the size of the history, so an open page that is watched keeps its answer until then. While there is no answer, when none comes and when one has an unknown shape, the page says so with the same notices as the [pages of the sessions](0016-session-pages.md). Of an answer with an unknown shape it shows nothing. The look needs no server, so it can be chosen in all of these cases.

## How it is tested

The unit tests go through each sentence and each line of a row. The stories of the page draw every source of a window, a percentage with and without the long context windows, windows that were cut and raised, every state of the file, more models than there are, a text of 24 pixels, all eight sets of colors and every failure, each [at both widths](0018-stories-and-component-tests.md#both-widths). One chooses the look with the real keyboard. The story `FollowsAnotherPage` of the switch in the menu has a second page inside the first write to the real storage, so that the browser sends its real event. A [test of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) reaches the page through the header, reads a made-up settings file with a secret in every place, and has a second tab follow a choice.

Not tested is a page that comes back from the memory of a real browser, because the browser of the tests keeps none there. A unit test stands for it. How the radio buttons look in Firefox and Safari was not tried either.
