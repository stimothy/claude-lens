---
id: "0010"
title: Web app
description: "How the web app is laid out and built, what its frame gives every page, how it asks the server, how it fits a narrow screen, how its theme works and which font it brings, how it draws charts, and how it is kept from loading anything from outside."
createdAt: 2026-12-24T11:24:00Z
updatedAt: 2026-12-26T15:24:44Z
---

# Web app

The package `packages/web` holds the pages in which a user sees their sessions. So far these are a [frame](0023-frame-of-the-web-app.md), with a header and a footer that stay in view and a theme that can be switched, and in it three [pages](0016-session-pages.md): the list of the sessions, what is known of a single one, and what the two main figures mean. The first two [update by themselves](0015-live-updates.md). The app is written in React and built with Vite into files that the [local server](0012-http-server.md) serves.

Its colors, its type, its sizes, its frame, its logo, its notices, its list of the sessions, its page of a session and its page of what the figures mean are those of the look that the Commander has picked, the draft called Instrument ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)).

## How the code is laid out

Each folder in `src/` is a topic, as in the server, and other topics reach it only through its `index.ts`. The files directly in `src/` are the start-up code, which connects the topics.

| Place | What it holds |
| --- | --- |
| `src/look/` | The [pieces that the pages share](#the-shared-pieces), such as the button |
| `src/theme/` | The colors, [the font](#the-font), the [named sizes](#the-named-sizes), the choice of the user, and the switch for it with the menu that holds it |
| `src/frame/` | [What stands around every page](0023-frame-of-the-web-app.md) with [the logo](0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab), and the pages for an unknown address and for a failure |
| `src/figures/` | How amounts, counts and times are written, and in `meaning/` the page that says [what the two main figures mean](0016-session-pages.md#what-the-two-figures-mean) |
| `src/charts/` | How totals over time are [drawn](#charts) |
| `src/api/` | What the app asks the server, how it checks the answers and [when it asks](#asking-the-server) |
| `src/live/`, `connection/`, `reading/` | The [live updates](0015-live-updates.md), the notice of a lost server with the stop button, and the state of the reading |
| `src/sessions/` | The [pages of the sessions](0016-session-pages.md): the list, which is the first page, in `list/`, and the page behind each entry in `details/` |
| `src/main.tsx`, `app.tsx`, `routes.tsx` | The start of the app and the list of its addresses |
| `src/first-script.ts` | What runs before the app, as [The first script](#the-first-script) explains |
| `.storybook/` | The configuration of Storybook, and what the component tests load before the stories: the [warm-up](0018-stories-and-component-tests.md#the-warm-up) and the check that everything [fits into the window](0018-stories-and-component-tests.md#both-widths) |
| `src/window-fit.stories.tsx` | The stories that test this check |
| `src/bars.stories.tsx` | The stories of the header and the footer around the whole app |
| `vite.config.mjs`, `page-head.mjs`, `content-security-policy.mjs` | The build |
| `make-tab-icon.mjs` | Makes [the icon of the tab](0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab) as a PNG, by hand and not in the build |

A topic may import only the topics above it in the list `WEB_TOPICS`: the pages stand in the frame, and the frame knows no page. The topic `look` stands first, so every other one can use it and it knows none of them. The web app imports nothing from the server and no module of Node.js. The two share only the types of the answers, which stand in `packages/contract`. [Import boundaries](0004-workspace-and-checks.md#import-boundaries) describes how this is checked.

The compiler options differ from those of the server in three points. The code runs in a browser, so it knows the types of the browser and not those of Node.js. Vite resolves the imports, so the compiler follows the rules of a bundler. And JSX is allowed. The stories and the tests load packages that bring in the types of Node.js for every file that is checked with them. The type check therefore runs a second time without them, with `tsconfig.build.json`, and this run refuses `process` or `Buffer` in the app's own code. The type check, the linter and the formatter cover the configuration of Storybook too. The files of the build are JavaScript, which only the linter and the formatter check.

## The frame

React Router decides by the address which page is shown. The addresses are real paths and not fragments after a `#`. `framedRoutes` in the topic `frame` puts every page between a header and a footer that stay in view while the page scrolls. [Frame of the web app](0023-frame-of-the-web-app.md) explains them, the logo, the icon of the tab and the small icons, and how a page is added.

## Narrow screens

Every page works in a window that is 320 CSS pixels wide, on a phone as well as beside other windows on a monitor. Nothing scrolls sideways and nothing is cut off, neither at that width nor at any above it. A box inside a page does not scroll sideways either.

The styles are written for the narrow window first. What stands side by side moves onto more lines when it lacks the room, so the frame needs no break point for its layout. Only the word "Stop" in the bar and the space at the sides of a page follow the width of the window. A part of a page that does need two forms, such as the [table of the tokens](0016-session-pages.md#the-page-of-a-session), takes its form from the width of its own place, with a container query, and not from that of the window. A story can then give it a place on each side of the break point, which it cannot do with the window. `index.html` tells a phone to show the page as wide as its screen.

The frame breaks a word or an address in a running text when it is longer than its line. A table cell, an item of a flex or grid row, an item that is centered in a flex column, an `inline-block`, a `fieldset` and a button are different: they never get narrower than their longest word, so that a number in a table is not cut in two. Where such an element holds a long address, the check fails until its own style lets the address break. An item of a row needs `min-width: 0`, and each of the others needs `overflow-wrap: anywhere`.

The app brings [a font of its own](#the-font), so a text is about as wide on one computer as on another. A letter that this font lacks, such as a Japanese one in the title of a session, comes from a font of the user's system, and so does a command that the user is to type. What fits must therefore have room to spare.

**A large text** needs more room in the same window. With a text size of 24 pixels in a window 320 pixels wide, the bar still holds the logo, the name and both buttons on one line in the font of the app, and is 66 pixels high. In a wider font it takes a second line. The choices of the theme are in a menu at every size, which is never wider than the window. The footer takes two lines. The notice of a page that gets no updates takes seven, so that the header is then 271 pixels high and leaves little of a small screen. A story draws the frame at this size with the notice and the open menu, and two more the [list of the sessions](0016-session-pages.md#the-list-of-sessions) and the [page of a session](0016-session-pages.md#the-page-of-a-session) with their longest texts. No story draws the other pages at another size of text than the usual one.

Every story is held to this, as [Both widths](0018-stories-and-component-tests.md#both-widths) and [A wide font](0018-stories-and-component-tests.md#a-wide-font) explain, so a new page needs no test of its own for it. It needs a story that shows it.

## Asking the server

A component never sends a request. It uses a hook of the topic `api`, such as `useSessionList`, which gives it the last good answer and the last failure beside each other. The hook `useIsSessionOnItsWay` only watches: it tells whether a request for a session is in flight. The hook `useStop` is the only one that changes something, and it asks the server to stop once at a time. The topic reaches the server through the port `Api`. Its adapter `HttpApi` calls the [routes of the server](0013-session-api.md), and turns every failure into one of a few classes of errors, so that no page looks at a status. A session that the server does not know is no failure but an answer, `null`, which takes the place of an older one like any other. The stories plug in an adapter that holds made-up answers in memory.

### When a page asks

[TanStack Query](https://tanstack.com/query), in version 5.108.9, holds the answers and tells the components of new ones. Its own reasons to ask are turned off but one: it sends a request whenever something begins to be shown, whatever it holds already. Another part of the list and another session begin anew, so going there asks as well. Every answer is kept until the page is closed or loaded anew. A part of 50 sessions takes about 36 KB of memory. The answer about one session takes far less, but its calls over time take up to 150 KB. Asking again replaces an answer, so only a new place in the list or a session that was not looked at before adds one.

Every other request goes through the class `RequestGate`. It keeps to one request in flight for each answer and cancels none. The following diagram shows what it does with a reason to ask.

```mermaid
flowchart TD
    reason["A page, the user or an event gives a reason to ask"] --> flight{"The gate looks whether a request is in flight"}
    flight -->|no| ask["The gate has the library ask, if something shows the answer"]
    flight -->|yes| wish["The gate remembers one wish for this answer"]
    wish --> ended["The request ends, in vain or not"]
    ended --> ask
```

There are two kinds of reasons:

- **A doubt of the page or the user**, `askAgain`. The page has become visible, the browser has brought it back from its memory or goes on with it after having frozen it (the event `resume`), the stream of events has opened, or the user has pressed "Try again". It always asks.
- **News from the server**, `askForNews`. An [event](0015-live-updates.md#what-a-page-asks-for) has told of a change. It does not ask after a failure of the server, and not while the page may not ask by itself.

A wish belongs to the answer and not to the page that shows it. When the user leaves the list during a request and comes back, the change that was told meanwhile is still asked for.

After a failure that can end by itself, the gate asks again 5 seconds later. A page that nobody sees makes neither these attempts nor a wish come true, because it asks for everything anyway once it is seen. It only makes the one request of its start, and asks when the browser goes on with it after having frozen it. A page that is cut off from the server waits in the same way, until the stream opens.

### Checking the answers

An answer comes from outside the app, so a schema checks it before a page uses it. Each answer has a file of its own in `api/answers/`. The schema is tied to the type in `packages/contract` with `schemaOf`, which compiles only when the two describe exactly the same: a field, a name or a `null` that only one of them has is an error. [contract-schemas.test.mjs](../../contract-schemas.test.mjs) holds that each kind of difference is noticed. A field that the server sends beyond the contract is dropped and breaks nothing. What two answers have in common, such as the fields of a session, stands in a file that both use, [session-summary-shape.ts](../../packages/web/src/api/answers/session-summary-shape.ts). Such a file gives a group of fields no written type, because that would be wider than the fields themselves and hide a missing `null` from `schemaOf`.

`schemaOf` can compare interfaces and unions, but takes an intersection for something else than the object it describes. The types of the contract therefore hold none. An object without a property is `Record<string, never>` there, because an empty interface accepts nearly any value, and its schema is `z.object({})`. A `readonly` field needs a schema with `.readonly()`.

The schemas are written with Zod. It normally makes JavaScript out of a schema while the page runs, which the content security policy refuses. The file `api/answers/zod.ts` turns this off with `jitless` before it hands out `z`, and it is the only file of the web app that may import Zod, so no schema can be made too early. A unit test fails when an answer is checked with code that was made while it ran.

### The ways out of a page

The linter refuses `fetch`, `EventSource`, `WebSocket`, `BroadcastChannel`, workers, locks and the other ways in which a page reaches a server or another page, everywhere in `packages/web`, also in stories. The list of files that may use them, in [eslint.network.mjs](../../eslint.network.mjs), names each adapter. This keeps the rule of one request in flight from being gone around by accident, and a story from reaching a server. It does not stop an author who means to get around it, such as through another name for `window`. That a page reaches no other address is the work of [the policy](#nothing-from-outside).

## The theme

All colors stand in [theme.css](../../packages/web/src/theme/theme.css) as CSS custom properties, such as `--color-text`. They are those of the picked look:

| Colors | What they stand for |
| --- | --- |
| `page`, `surface`, `tint` | The ground of a page, a panel on it, and what stands out from the panel, such as the row under the pointer |
| `text`, `text-muted` | A text, and one that matters less, such as the name of a figure |
| `border`, `line` | The edge of a thing, and a line that only guides the eye, such as the one between two rows or behind a chart |
| `bar`, `bar-text`, `bar-mark` | The bar at the top, which is dark in the light theme too, a text on it, and what is marked there |
| `action`, `action-text`, `focus` | A link or a button, the text on a filled button, and the outline of what has the focus |
| `success`, `warning`, `error` | A state, such as that of a running session, which a word always says as well |
| `series-1` to `series-5` | The lines of the charts |

The colors `series-3` to `series-5` are not used by any page yet. They wait for the charts of the third milestone. An error is red by default and for tritan vision. For protan and deutan vision it is brown, because no red could be told apart there.

There are eight sets of colors. Each is a theme, light or dark, combined with the default colors or with those for one of three types of color blindness: protan, deutan or tritan. Two attributes on the root element of the page choose the set:

| Attribute | Values | Without it |
| --- | --- | --- |
| `data-theme` | `light`, `dark` | The setting of the operating system |
| `data-color-vision` | `protan`, `deutan`, `tritan` | The default colors |

Every color is written as a pair, `light-dark(light, dark)`, so none can lack one of its two halves. A set for color blindness replaces only the colors that differ, and every other one comes from the default.

No other style sheet and no code may name a color. The test [theme-colors.test.mjs](../../theme-colors.test.mjs) refuses a color in the theme that is not a pair, and any color in the other style sheets, whether it is written as a number, with a function or by its name, such as `red`. A name that is written with an escape, such as `C\61nvas`, counts as the name that it stands for. The names of the system's colors, such as `CanvasText`, count too, and so does `transparent`: it is a color of its own and can hide a text, so a style sheet that needs it has to take it from the theme. The theme holds only pairs so far, so the test has to learn of it there first. `currentColor` is allowed on purpose. It names no color but takes the one that the theme gave the element, as icons and borders need.

The same test reads every string in the `.ts` and `.tsx` files of the app and its stories, because a component can be handed a color there. It leaves out the unit tests and the test helpers, whose colors are made up. A number or a function for a color is refused in any string. A name is refused where a color is asked for, such as in the attribute `stroke` or in a variable named `AXIS_COLOR`, and in a string that can only be the value of a property, such as `1px solid red`. Of the names around a string, only the nearest counts: in `AXIS_COLORS = { dark: "Canvas" }` that is `dark`, which asks for no color. A sentence may speak of a red dot. It is still refused where the nearest name asks for a color, such as `COLOR_HINT`. The words "color vision" in a name ask for none, so `COLOR_VISION_HINT` can hold such a sentence. A string that is nothing but the name of a color, such as a label "Orange", is refused as well, because nothing tells it from a color.

The test looks at the code and does not run it, so some colors get past it and are left to the review. These are known:

- a color that is put together while the app runs, such as `"r" + "ed"`;
- a color that a library brings itself. For the charts, [their story](#charts) sees it, because it looks at what the browser shows;
- a color in `index.html` or in an image, which the test does not read. For the icon of the tab, [a test of its own](0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab) does;
- a name of the system's colors that is also an ordinary word, such as `Canvas` or `Menu`, where the nearest name around it asks for no color, or where there is none. An example is `AXIS_COLORS = { dark: "Canvas" }`. The name of a function does not count for what is handed to it, and neither does another text that is handed over with it, as in `setProperty("color", "Canvas")` and `setAttribute("stroke", "canvas")`;
- a name of a color in a string with a word that the test does not know from the values of properties, where the nearest name around it asks for no color, or where there is none. Examples are the variables `tone = "red !important"` and `sky = "radial-gradient(circle, red, blue)"`.

Every color of the theme stands in one of four blocks of [theme.css](../../packages/web/src/theme/theme.css), one for the default colors and one for each type of color blindness. The test in the [next section](#colors-that-can-be-told-apart) refuses one anywhere else, such as inside `@media`. A color there would be shown only at times, and neither that test nor the story that measures the contrast would see it.

The oldest browsers that the app supports are Chrome 123, Firefox 125 and Safari 17.5, which is a choice of the product and the Commander's to change. Chrome and Safari need these versions for the function `light-dark()`. Firefox has that function since version 120, but by what is known it has the native popover of the [menu of the theme](0023-frame-of-the-web-app.md#the-header-and-the-footer) only since 125. Without the popover, the menu would always stand open. The build is told the three versions in `cssTarget`. Without it, Vite would rewrite the pairs for older browsers, and the page would ship other styles than the ones that the stories test.

### Colors that can be told apart

Some colors have to be told from each other, such as those of two lines in a chart. The test [theme-told-apart.test.mjs](../../theme-told-apart.test.mjs) works out how far apart they look to the people a set is for, and fails when two of a group are closer than 15. There are two groups:

- the five colors of the lines of the charts;
- the colors for success, warning and error, with the color of links and buttons.

A color can be in more than one group. Every other color stands on a list with the reason why it is in no group. The groups and the list are plain data in [color-groups.test-helper.ts](../../packages/web/src/theme/told-apart/color-groups.test-helper.ts). A color of the theme that is in neither fails the test, so each new one is decided on.

**The distance** is the plain distance in the color space Oklab, times 100, so that black and white are 100 apart. Oklab is made so that equal distances look about equally large.

**The color vision is simulated.** Published matrices turn a color into the one that a person with the full form of a type of color blindness sees. A set is looked at in these ways, and has to hold in each:

| Set | Ways of looking at it |
| --- | --- |
| Default | As it is |
| Protan, deutan | As it is, and with the model of Machado, Oliveira and Fernandes from 2009 |
| Tritan | As it is, with the same model, and with that of Brettel, Viénot and Mollon from 1997, because the first is less sure for tritan vision |

A set for color blindness also has to hold as it is, for those who have a milder form. The matrices are applied to linear RGB, and what lies outside the range of a screen is cut to it. The helpers in [told-apart/](../../packages/web/src/theme/told-apart) name the source of each value. They are code of the tests, and nothing of them reaches the page.

**A state is not held apart from plain text.** The word stays readable when "Running" looks like the text around it, and only emphasis is lost. A color of a state that is drawn into a chart one day joins the first group.

The calculation has limits. It cannot say whether real people with each type of color vision see what it says, and it looks at no form between the full one and none. It compares two colors as large areas, and thin lines are harder to tell apart. The default colors are not held to any type of color blindness: with deutan vision, their success, warning and error look nearly the same in the light theme. No color may therefore be the only sign of anything.

### The font

The app is written in IBM Plex Sans, on every computer. The font is a file of the project, [ibm-plex-sans-variable.woff2](../../packages/web/src/theme/font/ibm-plex-sans-variable.woff2), and [font.css](../../packages/web/src/theme/font.css) beside it tells the browser of it. The one file of 230 KB holds every weight from 100 to 700 and every width from 85% to 100%. The build copies it into `assets/`, so it comes from the address of the page itself, as [the policy](#nothing-from-outside) demands. A test of the whole flow holds that the browser loads it.

The font is under the SIL Open Font License 1.1 and not under the license of the project. The [text of its license](../../packages/web/src/theme/font/license.txt) stands beside the file, and has to stay with it wherever the font goes. The file also names its maker and its license inside itself, so the copy in the built app says both too.

When the file cannot be loaded, the text appears in the font of the system.

How plain elements look, such as a heading, a link and the outline of the focus, stands below the colors in `theme.css`.

### The named sizes

The distances, the corners and the font sizes have names like the colors. They stand in [sizes.css](../../packages/web/src/theme/sizes.css) beside the colors. Five distances make a scale for the space around and between things, from `--distance-tiny` to `--distance-huge`. A distance beside the scale is named after the one place that it is for, such as `--distance-list-indent`.

The text is 15 pixels large at the usual size of text, and so are the names of facts, such as "Cost" beside an amount. Small labels, such as the heads of table columns, the marks beside a title and the path of a project in the list, are 13, with the name `--font-size-tiny`. Every font size is one pixel larger than in the picked draft, so that the text is easier to read. With this text, a list of seven sessions, as in the draft, still fits into a window of 1200 by 900 pixels, and so does the [page of a session](0016-session-pages.md#the-page-of-a-session) with its two charts. Every one of these names is in use.

Two of the names are heights. `--chart-height` is that of [each chart](#charts), and stands here because it is what the page of a session has to spare. `--bar-height` is the least height of the bar at the top, and a browser that cannot place the menu of the bar [by its button](0023-frame-of-the-web-app.md#the-header-and-the-footer) needs it too.

No other style sheet writes such a size as a figure. The test [named-sizes.test.mjs](../../named-sizes.test.mjs) looks at each `font-size`, `font`, `border-radius`, `margin`, `padding` and `gap`, with their longhands. It allows a name in `var(...)` without a value to fall back on, `0`, `auto`, `inherit`, a percentage, and a `calc(...)` over these. A length in any unit is a figure, also one that follows the text, such as `0.5lh`. The amounts of a chart need just that one, so it has the name `--distance-half-line`.

Other measures stand where they are used: the width of a border, how wide or high something is, and the width at which a table changes its form. The test also misses a figure that another style sheet first puts into a custom property of its own, one in a property whose name is written with an escape, and one that a component sets through `style`. These are left to the review. It does not know which names there are either. A misspelled one is caught only once the app is built, by [the check of the built page](#what-the-check-of-the-built-page-refuses).

### How the choice is kept

The switch in the menu of the header changes the two attributes at once and keeps the choice for the next visit. It keeps it through the port `ThemeChoices`, for which the start-up code picks the adapter `LocalStorageThemeChoices`. That one uses the browser's `localStorage`, under the names `claude-lens.theme` and `claude-lens.color-vision`. A stored value that the app does not know counts as no choice. The port saves the theme and the color set apart, and the adapter writes only the one that changed. A choice in one tab of the browser therefore never takes back one that was made in another, even when both save at the same moment. A tab that is open already shows the other choice after it is loaded anew.

The browser keeps such a choice for one address, and the browser alone keeps it ([D0139](../decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)). When the tool runs on another port, the choice starts anew, so it never lasts for a server that is started with `--port 0`. Another browser has a choice of its own, also the default browser of the system when the tool opens the page there. A browser can drop what it keeps: in a private window, when it is set to clear on quit, and possibly after some days without a visit, which nobody has checked for this address. A setting that the server has to know cannot be kept this way, and the place of the look is weighed again when the first one is built.

A browser can refuse its storage and throw an error. The app still works: it starts in the theme of the system, and a choice in the switch shows at once but is gone on the next visit. The error appears in the browser's console.

### The first script

The app starts only after the browser has read the whole page, and by then the browser may have painted it. A user who chose the dark theme on a light system would see a white flash. A script of its own therefore sets the two attributes before anything is painted, as the following diagram shows.

```mermaid
sequenceDiagram
    participant Browser
    participant First as First script
    participant App
    Browser->>First: runs it and waits for it
    First->>Browser: sets the two attributes from the stored choice
    Browser->>Browser: paints the page in the right theme
    Browser->>App: starts it
    App->>Browser: shows the page and the switch
```

The script is written in TypeScript in `src/first-script.ts` and uses the same code as the app for the names, the values and the storage. A small Vite plugin of the project, [page-head.mjs](../../packages/web/page-head.mjs), builds it into a file of its own and puts it at the top of the page.

## The shared pieces

The topic `look` holds what looks the same on every page, so that a change of the look is made once:

- **`Button`** is what the user presses on a page. Only the first button of the frame has a look of its own, because it lies over the header and shows only while it has the focus.
- **`BarButton`** is what the user presses in the bar at the top: an icon with a name, and with a word beside it where there is room.
- **`ChoiceField`** is a label above a native list, such as that of the themes. It shows the choice that it is given and keeps none itself.
- **`Panel`** is a part of a page with a thin frame and a heading, such as that for the state of the reading. Something small can stand beside the heading, such as a link. While a panel has nothing to show it takes no room, but what is in it stays in the page, because a screen reader reads out only what changes in a place that it knows already.
- **`NoticeBox`** is the box that says that something has failed, with what the user can do about it. A screen reader reads it out when it appears.
- **`usePopoverClosedElsewhere`** closes a native `popover` when the focus moves elsewhere, wherever it was before, because the popover would then cover what has the focus. The browser closes one only with Escape and with a press elsewhere. The menu of the theme and the [explanation of "Incomplete"](0016-session-pages.md#the-list-of-sessions) both use it. The popover stays open when its button gets the focus or something in it does, when only the window loses the focus, and when an element around it gets the focus. The last one happens when the user presses a text in the popover, because the browser then gives the focus to the main part of the page.
- **`tableStyles`** are the rules that the tables share. They are a style sheet and no component, because the tables hold different things and only look alike. A table takes the class `table` from there and adds one of its own, with [its form for a narrow place](#narrow-screens).

A piece that has states of its own has a story. The others are seen in the stories of the pages.

## Charts

[Recharts](https://recharts.github.io), in version 3.11.3, draws the charts. Only the topic `charts` knows it: a page hands over its totals and gets the finished charts, so another library could take its place there. The package `react-is` is installed beside it, in the version of React, because Recharts asks for it.

The component `TotalsOverTime` draws totals that only grow, each in a chart of its own below the others, over the same stretch of time. It keeps to these rules:

- **A total rises only where something was added.** The line is a stair without a gap, so a pause is level. It is solid as far as the total is sure, and dashed from the moment on at which it can have been higher.
- **No two labels of an axis say the same.** The amounts are at most five round steps from 0 up. The times stand at equal distances, and name the day, the second or the year only when they need it to differ. In an hour that comes twice because the clocks go back, they also name the time zone, such as "1:30 AM EDT" and "1:30 AM EST". They are fewer when the stretch is too short for five. When even its two ends read alike, only the first one stands there.
- **No width is worked out from a number of characters.** The amounts are ordinary text in the first column of a grid that all charts share, so the browser makes this column as wide as the longest of them, in whatever language and font. The axes of time therefore stay in line. The library measures how much room the times have.
- **A time that lacks the room is left out.** It has to stand at least 6 pixels from the next one. In a narrow window some of the times between the two ends go in this way. The last one always stays. The first one goes too when the two ends do not fit beside each other, as with a large text in a window 320 pixels wide when the session went on over midnight and both name their day. The start of the session is among its facts.
- **It is 9.5rem high at every width,** which is 152 pixels at the usual size of text and is named `--chart-height`. Both charts of a session so fit [into a window of 1200 by 900 pixels](0016-session-pages.md#the-page-of-a-session) with the rest of its page, also with a line below each. The height grows with the text, because the amounts beside the lines need room below each other. The style sheet gives the row of the drawing this height. Left to itself, the SVG would keep its old shape whenever the page gets wider, and be drawn over what stands below it.
- **It is one image for a screen reader**, with a name that says what it shows. The library could also let the arrow keys walk through the points, and this is turned off, because a chart has up to 500 of them. A page therefore gives the same figures as a table.
- **It appears without an animation.** The chart of a running session is drawn anew again and again, and would never rest.

**The library loads with the app**, also for a user who never opens a session. It takes the scripts of the app from about 470 KB to 850 KB. The page then shows its first content about 35 ms later on the computer that it was measured on, and also when the browser slows its processor to a quarter. A part that loads only when it is needed would save this, but it would add a state in which the chart is still loading, and one in which its file is gone after an update. The build warns of a script above 500 KB, and this warning is left as it is. To draw both charts of 500 points anew takes that computer about 17 ms, and up to 35 ms right after the page has loaded.

A story draws both kinds of line in all eight sets of the theme. It fails when the browser shows a color that is not of the theme, also one that the library brings itself, and when a text or a line can be seen through, because the contrast of the theme was measured without that.

## Nothing from outside

The app loads nothing from another address: no font, script, style or image. The font and the icons that it needs are its own. Three things hold it to this.

- **The page forbids it.** The build writes a content security policy into the head of `index.html`, above everything that the page loads. It allows only files from the address of the page itself.
- **The build leaves nothing written into the code.** Vite would turn a small image into text inside a style or a script, which the policy refuses. `assetsInlineLimit` turns this off.
- **The built page is checked.** `npm run test:build` runs [check-built-page.mjs](../../check-built-page.mjs) on the page and its styles, as the next section explains.

### What the check of the built page refuses

The check knows the few things that the page needs and refuses everything else, so nobody has to foresee what could go wrong. [built-page.mjs](../../built-page.mjs) holds the list. A page passes when all of these hold:

- **It starts as the build writes it:** with the opening of the document, the whole policy as the project wrote it, and the first script in the form for which the browser waits. Nothing but white space stands above or between them, and only the characters that HTML counts as such. A browser would ignore a policy in a comment or in the body, and one further down would not hold for what stands above it.
- **Below that, it holds only known elements with known attributes,** and every script has a `src` and nothing but white space between its tags. A browser reads no element there, so an element that the page needs could otherwise be missing without being noticed. A script or a style written into the page fails, and so do a `style` attribute, an attribute that runs code, such as `onclick`, and a `<meta>` that sends the browser to another address, which the policy would not stop. An element or an attribute that the page newly needs is added to the list knowingly, as `type` and `sizes` were for the icon of the tab.
- **It tells a phone how wide it is,** with the one `<meta name="viewport">` that the check knows. Without it, a phone lays the page out for a wide screen and shows it small. Any other `<meta>` with a name fails, also one that would keep the user from zooming.
- **It names [the icon of the tab](0023-frame-of-the-web-app.md#the-logo-and-the-icon-of-the-tab) twice,** as an SVG and as a PNG, each with its type.
- **Every address names a file of the build.** In the page, these are the attributes `src` and `href`. In the styles, they are every `url()` and every quoted text that holds `/`, `\` or `:`, wherever it stands, such as in `@import` or `image-set()`. No address of another server can be written without one of these three characters. A file that is named without them in `image-set()`, and is missing, is not noticed. There, an address that starts with `#` may stand too, because it points into the page itself.
- **The styles hold nothing that the check cannot read.** It refuses a backslash outside a quoted text, because CSS reads `u\72l(` as `url(` and an escape could so hide an address. It refuses a quote without its partner and a `url()` whose bare address holds a quote, a space or a parenthesis, because what follows would be read wrongly. A comment may hold all of these. The check does not learn the spellings but refuses them all, and the build writes none today.
- **The pairs of the theme were not rewritten.**
- **Every name that the styles use has a value.** For each `var(--...)`, one of the built style sheets has to give the name a value, also when there is another value to fall back on. A browser would drop the whole value without a word, so a misspelled distance would be 0. The check also fails when the app no longer loads `sizes.css` or `theme.css`. Only `--space-above` and `--time-axis`, which the charts set while the page runs, and `--room-for-header`, which [the frame](0023-frame-of-the-web-app.md#the-header-and-the-footer) sets then, are left out. A name in a component, such as the color of an axis, is not checked.

The check does not look for addresses in the scripts, because the texts of React's error messages hold some that nothing loads. There, the policy alone is the guard.

### What the policy means for the code

The policy refuses styles written into the page, which are a `<style>` element and a `style` attribute in HTML. The `style` property of a React component still works, because React sets it through a script. A library that adds a `<style>` element would be refused, so a change that brings one has to respect the policy or change it knowingly. Recharts respects it.

The component tests and Vite's development server do not run under the policy, so neither shows a violation of it. The [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) do: they open the built app in Chromium and fail at every violation. One of them has the charts draw each kind of line that they have: solid, solid and from some moment on dashed, and dashed from its start. It looks at each in a wide and in a narrow window, so an upgrade of Recharts that writes a style into the page with one of them fails there. Charts whose lines are the same and whose texts differ, such as those of a session of several days or with very long figures, are not opened under the policy. These tests are also the only ones that run `main.tsx`, which picks the kind of addresses, the place where the choice of theme is kept, the adapters that reach the server and the other pages, and the moments at which a page is seen again.

### What the app needs from the server

The app relies on the server for the following, and [HTTP server](0012-http-server.md#the-web-app) describes how the server does it:

- **It sends the same policy as a header**, with `frame-ancestors 'none'` added, which a policy in the page cannot hold. The text belongs to the web app and stands only in [content-security-policy.mjs](../../packages/web/content-security-policy.mjs). The server takes it from the page that was built, so that there is no second copy to keep up to date.
- **It answers the address of a page with `index.html`.** This holds for every path that is no file of the build, also one with a dot in it, except under `/api` and `/assets/`, where an unknown path is an error. The app itself shows what it does not know.
- **It never lets `index.html` be cached.** The files in `assets/` have a name that changes with their content, but the page that names them does not.

## Stories and component tests

[Stories and component tests](0018-stories-and-component-tests.md) says what a story has to pass as a component test in a real browser, what these tests need to run and what Storybook sends and loads.

## Accessibility

The frame gives every page a language, a header, a main part and a footer that a screen reader can jump to, and one main heading. The first button on every page takes the keyboard past the header, and it shows only while it has the focus. What the keyboard has put the focus on is outlined.

When the user goes to another page of the app, or to another part of a list, the focus moves to the main part. This goes by the path and the query of the address. It does not scroll, because the router decides what is in view. The link that led there is often gone with the old page, and the keyboard would otherwise have to start from nothing. The first page that is loaded leaves the focus where the browser puts it. The Tab key never stops at the main part itself, and after a click with the mouse the browser shows no outline around it. A simulated click cannot show this last point, so no story checks it.

Everything in the frame that is pressed is at least 24 by 24 CSS pixels large, which a story measures, so that a finger can hit it. For every story, the accessibility check asks the same of what is pressed, or enough room around it, as WCAG 2.2 does. It does not ask it of a link inside a text or of a field inside its label, so the size of such a field is left to its own story.

The theme switch is made of two native `select` elements with labels, in a menu that is a native `popover`. The browser so makes them work with the keyboard, closes the menu with Escape and tells a screen reader whether it is open. A story checks that the Tab key reaches the first button, the link, the button of the menu and the button that stops the server in this order, and then the link to what the figures mean and those of the list. While the menu is open, its two fields come right after its button. The question before a stop is a native `dialog`, so the browser keeps the focus inside it and closes it with Escape. How a native field answers the other keys is the browser's to test, and the simulated keys of a story do not reach it. Where a story has to show what the browser itself does with a key or a press, it uses the keyboard and the mouse of the test browser, with [real-input.test-helper.ts](../../packages/web/src/look/real-input.test-helper.ts). Storybook's interface has neither, so such a story fails there.

A story shows every color of the theme in all eight sets and measures the contrast from what the browser shows. It fails when `theme.css` holds a color that it does not know, and when a choice does not show the light or the dark half that it should. Text needs 4.5 to 1 on the page, on a panel and on its tint. The border, the outline of the focus and the series of a chart need 3 to 1 on the page and on a panel, and [another story](0023-frame-of-the-web-app.md) looks at the outline itself, also on the bar. What stands on the bar at the top or on a filled button needs 4.5 to 1 there. Only `line` is held to no contrast, because nothing is lost when it is not seen. The story also fails when two sets are the same. It does not look inside a block such as `@media`. It does not have to, because another test [refuses a color of the theme there](#the-theme).

A screen reader is told of a notice when it appears and not again with every attempt that fails. It is not told when the list changes, nor when the line in the footer does, because what there is to explain of the reading stands in a notice too. The mark of a running session is a word beside its dot, so it does not depend on the color. After "Try again" has worked, the button is gone and the browser decides where the focus goes. No test uses a screen reader, or a browser other than Chromium.

A test works out [whether the colors of a set can be told apart](#colors-that-can-be-told-apart) by the people it is made for. It simulates their color vision, and no such person has looked at the colors.
