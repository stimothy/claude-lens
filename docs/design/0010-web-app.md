---
id: "0010"
title: Web app
description: "How the web app is laid out and built, what its frame gives every page, how it fits a narrow screen, how its theme works, how it is kept from loading anything from outside, and how its stories are run as component tests."
createdAt: 2026-12-24T11:24:00Z
updatedAt: 2026-12-25T02:19:28Z
---

# Web app

The package `packages/web` holds the page in which a user is going to see their sessions. So far it is only a frame: a header, a footer, a theme that can be switched, and one page that says there is nothing to show yet. It is written in React and built with Vite into files that the [local server](0012-http-server.md) serves.

Its look is deliberately plain. The design, the logo and the final colors are chosen later.

## How the code is laid out

Each folder in `src/` is a topic, as in the server, and other topics reach it only through its `index.ts`. The files directly in `src/` are the start-up code, which connects the topics.

| Place | What it holds |
| --- | --- |
| `src/theme/` | The colors, the choice of the user and the switch for it |
| `src/frame/` | What stands around every page, and the pages for an unknown address and for a failure |
| `src/sessions/` | The first page |
| `src/main.tsx`, `app.tsx`, `routes.tsx` | The start of the app and the list of its addresses |
| `src/first-script.ts` | What runs before the app, as [The first script](#the-first-script) explains |
| `.storybook/` | The configuration of Storybook, and what the component tests load before the stories: the [warm-up](#the-warm-up) and the check that everything [fits into the window](#both-widths) |
| `src/window-fit.stories.tsx` | The stories that test this check |
| `vite.config.mjs`, `page-head.mjs`, `content-security-policy.mjs` | The build |

A topic may import only the topics above it in the list `WEB_TOPICS`: the pages stand in the frame, and the frame knows no page. The web app imports nothing from the server and no module of Node.js. [Import boundaries](0004-workspace-and-checks.md#import-boundaries) describes how this is checked.

The compiler options differ from those of the server in three points. The code runs in a browser, so it knows the types of the browser and not those of Node.js. Vite resolves the imports, so the compiler follows the rules of a bundler. And JSX is allowed. The stories and the tests load packages that bring in the types of Node.js for every file that is checked with them. The type check therefore runs a second time without them, with `tsconfig.build.json`, and this run refuses `process` or `Buffer` in the app's own code. The type check, the linter and the formatter cover the configuration of Storybook too. The files of the build are JavaScript, which only the linter and the formatter check.

## The frame

React Router decides by the address which page is shown. The addresses are real paths and not fragments after a `#`.

`framedRoutes` in the topic `frame` takes the pages and puts them into the frame. The frame stays when a page fails: an error page takes the place of the page, and the browser's console holds the error. An address that belongs to no page gets a page that says so.

To add a page, write a component in the folder of its topic and give it an address in `routes.tsx`. The component renders exactly one `Page`, which takes the title and sets both the main heading and the title of the browser's tab. The file `index.html` holds no title, because the browser would show that one instead.

## Narrow screens

Every page works in a window that is 320 CSS pixels wide, on a phone as well as beside other windows on a monitor. Nothing scrolls sideways and nothing is cut off, neither at that width nor at any above it. A box inside a page does not scroll sideways either.

The styles are written for the narrow window first. What stands side by side moves onto more lines when it lacks the room, so the frame needs no break point. `index.html` tells a phone to show the page as wide as its screen.

The frame breaks a word or an address in a running text when it is longer than its line. A table cell, an item of a flex or grid row, an item that is centered in a flex column, an `inline-block`, a `fieldset` and a button are different: they never get narrower than their longest word, so that a number in a table is not cut in two. Where such an element holds a long address, the check fails until its own style lets the address break. An item of a row needs `min-width: 0`, and each of the others needs `overflow-wrap: anywhere`.

Every story is held to this, as [Both widths](#both-widths) explains, so a new page needs no test of its own for it. It needs a story that shows it.

## The theme

All colors stand in [theme.css](../../packages/web/src/theme/theme.css) as CSS custom properties, such as `--color-text`. There are colors for the page and its text, for actions and the focus, for success, warning and error, and for four series of a chart. **All values are provisional** until the look is chosen.

There are eight sets of colors. Each is a theme, light or dark, combined with the default colors or with those for one of three types of color blindness: protan, deutan or tritan. Two attributes on the root element of the page choose the set:

| Attribute | Values | Without it |
| --- | --- | --- |
| `data-theme` | `light`, `dark` | The setting of the operating system |
| `data-color-vision` | `protan`, `deutan`, `tritan` | The default colors |

Every color is written as a pair, `light-dark(light, dark)`, so none can lack one of its two halves. A set for color blindness replaces only the colors that differ, and every other one comes from the default.

No other style sheet may name a color. The test [theme-colors.test.mjs](../../theme-colors.test.mjs) refuses a color in the theme that is not a pair, and any color in the other style sheets, whether it is written as a number, with a function or by its name, such as `red`. The names of the system's colors, such as `CanvasText`, count too, and so does `transparent`: it is a color of its own and can hide a text, so a style sheet that needs it has to take it from the theme. The theme holds only pairs so far, so the test has to learn of it there first. `currentColor` is allowed on purpose. It names no color but takes the one that the theme gave the element, as icons and borders need.

The test reads only style sheets. A color that is given to a component in a `.tsx` file, as a chart library takes it, is not covered yet. Neither is a name that is written with an escape, such as `C\61nvas`.

The function `light-dark()` needs Chrome 123, Firefox 120 or Safari 17.5. These versions are therefore the oldest that the app supports, which is a choice of the product and the Commander's to change. The build is told so in `cssTarget`. Without it, Vite would rewrite the pairs for older browsers, and the page would ship other styles than the ones that the stories test.

### How the choice is kept

The switch in the header changes the two attributes at once and keeps the choice for the next visit. It keeps it through the port `ThemeChoices`, for which the start-up code picks the adapter `LocalStorageThemeChoices`. That one uses the browser's `localStorage`, under the names `claude-lens.theme` and `claude-lens.color-vision`. A stored value that the app does not know counts as no choice. The port saves the theme and the color set apart, and the adapter writes only the one that changed. A choice in one tab of the browser therefore never takes back one that was made in another, even when both save at the same moment. A tab that is open already shows the other choice after it is loaded anew.

The browser keeps such a choice for one address. When the tool runs on another port, the choice starts anew. The settings of a later version may keep it on the server instead.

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

## Nothing from outside

The app loads nothing from another address: no font, script, style or image. Three things hold it to this.

- **The page forbids it.** The build writes a content security policy into the head of `index.html`, above everything that the page loads. It allows only files from the address of the page itself.
- **The build leaves nothing written into the code.** Vite would turn a small image into text inside a style or a script, which the policy refuses. `assetsInlineLimit` turns this off.
- **The built page is checked.** `npm run test:build` runs [check-built-page.mjs](../../check-built-page.mjs) on the page and its styles, as the next section explains.

### What the check of the built page refuses

The check knows the few things that the page needs and refuses everything else, so nobody has to foresee what could go wrong. [built-page.mjs](../../built-page.mjs) holds the list. A page passes when all of these hold:

- **It starts as the build writes it:** with the opening of the document, the whole policy as the project wrote it, and the first script in the form for which the browser waits. Nothing but white space stands above or between them, and only the characters that HTML counts as such. A browser would ignore a policy in a comment or in the body, and one further down would not hold for what stands above it.
- **Below that, it holds only known elements with known attributes,** and every script has a `src` and nothing but white space between its tags. A browser reads no element there, so an element that the page needs could otherwise be missing without being noticed. A script or a style written into the page fails, and so do a `style` attribute, an attribute that runs code, such as `onclick`, and a `<meta>` that sends the browser to another address, which the policy would not stop. An element or an attribute that the page newly needs is added to the list knowingly.
- **It tells a phone how wide it is,** with the one `<meta name="viewport">` that the check knows. Without it, a phone lays the page out for a wide screen and shows it small. Any other `<meta>` with a name fails, also one that would keep the user from zooming.
- **Every address names a file of the build.** In the page, these are the attributes `src` and `href`. In the styles, they are every `url()` and every quoted text that holds `/`, `\` or `:`, wherever it stands, such as in `@import` or `image-set()`. No address of another server can be written without one of these three characters. A file that is named without them in `image-set()`, and is missing, is not noticed. There, an address that starts with `#` may stand too, because it points into the page itself.
- **The styles hold nothing that the check cannot read.** It refuses a backslash outside a quoted text, because CSS reads `u\72l(` as `url(` and an escape could so hide an address. It refuses a quote without its partner and a `url()` whose bare address holds a quote, a space or a parenthesis, because what follows would be read wrongly. A comment may hold all of these. The check does not learn the spellings but refuses them all, and the build writes none today.
- **The pairs of the theme were not rewritten.**

The check does not look for addresses in the scripts, because the texts of React's error messages hold some that nothing loads. There, the policy alone is the guard.

### What the policy means for the code

The policy refuses styles written into the page, which are a `<style>` element and a `style` attribute in HTML. The `style` property of a React component still works, because React sets it through a script. A chart library that adds a `<style>` element would be refused, so a change that brings one has to respect the policy or change it knowingly.

The component tests and Vite's development server do not run under the policy, so neither shows a violation of it. Only a test that opens the built app in a browser can do that, and there is none yet. Until then, no test runs `main.tsx` either, which picks the kind of addresses and the place where the choice of theme is kept.

### What the app needs from the server

The app relies on the server for the following, and [HTTP server](0012-http-server.md#the-web-app) describes how the server does it:

- **It sends the same policy as a header**, with `frame-ancestors 'none'` added, which a policy in the page cannot hold. The text belongs to the web app and stands only in [content-security-policy.mjs](../../packages/web/content-security-policy.mjs). The server takes it from the page that was built, so that there is no second copy to keep up to date.
- **It answers the address of a page with `index.html`.** This holds for every path that is no file of the build, also one with a dot in it, except under `/api` and `/assets/`, where an unknown path is an error. The app itself shows what it does not know.
- **It never lets `index.html` be cached.** The files in `assets/` have a name that changes with their content, but the page that names them does not.

## Stories and component tests

A story shows one state of a component. It stands beside the component, in `<file>.stories.tsx`. Every story is also a component test: `npm run test:component` runs all of them in Chromium, a real browser, without a window. Storybook's addon for Vitest turns the stories into tests, and [vitest.component.config.mjs](../../vitest.component.config.mjs) sets this up apart from the other tests, which so never load Storybook.

A story passes when all of these hold:

- The component renders without an error.
- The accessibility check finds no problem. The addon alone would only warn, so `.storybook/preview.ts` makes a problem a failure. It also turns on the rule on the least size of what is pressed, which the check leaves out by itself.
- Everything fits into the window, as [Both widths](#both-widths) explains.
- It loads no installed package while it runs, as [The warm-up](#the-warm-up) explains.
- Its `play` function passes, if it has one. This function uses the component as a user would and checks what happens. A component that does something needs such a story, which is left to the review.

The linter refuses what would weaken a story: the tag `!test`, any setting of the accessibility check, and the lists that hide a story from Storybook.

The stories of one file share a page. The preview takes back what a story changed on the root element, and a story keeps a choice of theme in memory. A play function makes what it changes itself, such as a router or a store of choices, and hands it to `mount`, so that a story can run again on the same page. Only two stories use the real `localStorage`, and they empty it before and after.

Every story runs twice on one page, and both runs have to pass. State that is made once, when the file loads, is as the first run left it when the second one starts, so a story that depends on it fails. This is no second chance: it can only add a failure, and one in the first run stays a failure.

### Both widths

In the first run of a story the window is 1200 pixels wide, and in the second one 320. The whole story runs at both widths, with its `play` function and the accessibility check, so **a `play` function has to work at both.** The message of a failure names the width of the window. An error that both runs share is printed once, with the width of the first, and is marked `(initial run, 1st repeat)`. A failure in the second run alone comes either from the narrow window or from something that the first run left behind.

At the end of each run, the check first makes sure that the window has the width of that run. Then it looks at every element of the page and refuses three things:

- an element whose content is wider than itself, such as a text that does not break or a box that scrolls sideways;
- an element that reaches past the left or the right edge of the window;
- an element that hides the lower part of its content because it is too low.

A field in which the user writes may hold more than it shows, because what the user writes scrolls inside it. This is the only exception. The list in [window-fit.ts](../../packages/web/.storybook/window-fit.ts) holds it. A change that needs another one, such as for a wide table, brings that to the Quartermaster first and then adds it there with its reason. To hide something until it has the focus, use `clip-path`, as the first button of the frame does. An element of one pixel or one outside the window fails.

The check does not notice these, which are left to the review:

- a `select` that is narrower than the choice it shows, or a date field or a placeholder that is cut off;
- a shape that is cut off at the edge of its SVG;
- a text that runs out of a box that is too low, onto what follows;
- what is cut off at the left or at the top of its box, or lies above the window;
- something fixed that is higher than the window, or a `body` that does not scroll although its content is higher;
- a width of `100vw`, which is too wide where the scroll bar takes room, as it does not in the tests;
- one thing that lies over another;
- what fits at 320 and at 1200 pixels but not at a width between them, which takes a break point;
- what a story shows only for a while, such as a menu that its `play` function closes again. A story that ends with the menu open shows it to the check;
- what appears only after the story has ended, so the `play` function of a story that loads something has to wait for it.

[both-widths.ts](../../packages/web/.storybook/both-widths.ts) does this for the component tests, which load it before the stories. Storybook sets a width of its own when a test starts, so the preview has to set that of the run afterwards. It does so only when `both-widths.ts` has asked for it. In Storybook's interface nobody does, and there the user sets the width. The stories in [window-fit.stories.tsx](../../packages/web/src/window-fit.stories.tsx) test with made-up elements what the check finds, and are left out of the interface. [both-widths.test.mjs](../../both-widths.test.mjs) holds that every run of a story is held to it.

### The warm-up

Vitest stops each run of a story after 15 seconds, its limit for a test in a browser. Storybook loads the client of React DOM and the accessibility check only when a story first needs them. Together they are about 9 MB, and every file of stories has a page of its own that loads them anew. On a very busy computer, this loading alone brought the first story of a file to the limit.

[warm-up.ts](../../packages/web/.storybook/warm-up.ts) therefore runs an empty story, with the accessibility check, before the stories of each file. By the first story, everything is loaded. Vitest sets no limit for this file, so a slow computer only makes the run longer. An error in it fails every story of the file. Vitest does not stop a warm-up that hangs either: in CI, the limit of five minutes for the job does, and on a computer the user has to.

[late-packages.ts](../../packages/web/.storybook/late-packages.ts) holds the stories to this. It fails a run in which the browser loads anything of an installed package, however fast that was. A package that a story waits for therefore shows every time, and not only on a busy computer. A load that no story waits for counts in the run in which it arrives, which can be the run of another story, and it is missed when it arrives after the last one. The message names the files that were loaded. The way out is to have the warm-up load them, for a package of the app with an `import` in that file. The app's own files may be loaded at any time. A run that has already failed for another reason is not checked, because Storybook then loads more to report a problem with the accessibility. [late-packages.test.mjs](../../late-packages.test.mjs) tests the check.

### The packages that the browser loads

The configuration lists the installed packages that the browser loads, in `LOADED_PACKAGES`. Vite would otherwise find them during the first run and load the page anew, which breaks the tests that are running. The option `noDiscovery` keeps it from doing so. A package that is missing in the list therefore never breaks only some runs: either the stories fail in every run, or they pass without it.

`storybook.lock` in `.storybook/` is written by Storybook when it first runs, and asks to be committed. It holds the version and the time of that run.

### The browser

`npm run browser:install` downloads the browser that belongs to the installed version of Playwright. It fetches Chromium's headless shell, and FFmpeg, which the command cannot leave out, and puts them where Playwright keeps its browsers, by default in the home folder. The variable `PLAYWRIGHT_BROWSERS_PATH` names another place, for the download and for the tests.

The packages `playwright` and `@playwright/test`, which tests of whole flows are going to need, have to stay on the same version, because each version asks for a browser of its own.

### What Storybook sends and loads

Storybook reports each run of the component tests to its makers unless `disableTelemetry` is set in `.storybook/main.ts`. It is set, and [storybook.test.mjs](../../storybook.test.mjs) fails when it is not. A run of the component tests then contacts no address but its own.

The user interface of Storybook is another matter. It is a page that shows every story, in which a person can look at a component and try it by hand. `npm run storybook` starts it at `http://localhost:6006`. The script is for people only, and an agent never runs it, because the interface reaches outside the project:

- **It fetches news** from `storybook.js.org` whenever it is opened. No setting stops this: `disableWhatsNewNotifications` only hides the notice.
- **It writes to the home folder.** Its settings, and a note of each interface that is running, go to the folder `.storybook` there.

The script turns off what can be turned off. With `--no-version-updates`, Storybook does not ask for newer versions, and `disableTelemetry` holds for the interface as well. With `--host 127.0.0.1`, no other machine can reach it. Storybook would choose this address by itself too, but the script does not depend on that. A variable `SBCONFIG_HOSTNAME` in the environment would win over it. The same test holds the text of the script. No test starts the interface.

The button in the interface that runs the tests does not work in this project. The addon looks for a configuration of Vitest under another name than `vitest.component.config.mjs`, so the tests run only from the command line.

## Accessibility

The frame gives every page a language, a header, a main part and a footer that a screen reader can jump to, and one main heading. The first button on every page takes the keyboard past the header, and it shows only while it has the focus. What the keyboard has put the focus on is outlined.

When the user goes to another page of the app, the focus moves to the main part. The link that led there is often gone with the old page, and the keyboard would otherwise have to start from nothing. The first page that is loaded leaves the focus where the browser puts it. The Tab key never stops at the main part itself, and after a click with the mouse the browser shows no outline around it. A simulated click cannot show this last point, so no story checks it.

Everything in the frame that is pressed is at least 24 by 24 CSS pixels large, which a story measures, so that a finger can hit it. For every story, the accessibility check asks the same of what is pressed, or enough room around it, as WCAG 2.2 does. It does not ask it of a link inside a text or of a field inside its label, so the size of such a field is left to its own story.

The switch is made of two native `select` elements with labels, so the browser makes them work with the keyboard. A story checks that the Tab key reaches the button, the link and both fields in this order. How a native field answers the other keys is the browser's to test, and the simulated keys of a story do not reach it.

A story shows every color of the theme in all eight sets and measures the contrast from what the browser shows. It fails when `theme.css` holds a color that it does not know, and when a choice does not show the light or the dark half that it should. Text needs 4.5 to 1, and the border, the outline of the focus and the series of a chart need 3 to 1, each on both backgrounds. The story also fails when two sets are the same. It does not look at colors inside a block such as `@media`, so a change that adds one to `theme.css` has to extend the story.

No test checks that the colors of a set can be told apart by the people it is made for. The provisional values were chosen with a simulation of each type of color blindness.
