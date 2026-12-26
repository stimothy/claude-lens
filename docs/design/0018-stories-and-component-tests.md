---
id: "0018"
title: Stories and component tests
description: "What a story of the web app has to pass as a component test, at which widths and in which font it is drawn, which packages and which browser these tests need, and what Storybook sends and loads."
createdAt: 2026-12-26T06:55:51Z
updatedAt: 2026-12-26T16:32:58Z
---

# Stories and component tests

This document is about the stories of the [web app](0010-web-app.md) and the component tests that they make.

A story shows one state of a component. It stands beside the component, in `<file>.stories.tsx`. Every story is also a component test: `npm run test:component` runs all of them in Chromium, a real browser, without a window. Storybook's addon for Vitest turns the stories into tests, and [vitest.component.config.mjs](../../vitest.component.config.mjs) sets this up apart from the other tests, which so never load Storybook.

A story passes when all of these hold:

- The component renders without an error.
- The accessibility check finds no problem. The addon alone would only warn, so `.storybook/preview.ts` makes a problem a failure. It also turns on the rule on the least size of what is pressed, which the check leaves out by itself.
- Everything fits into the window, as [Both widths](#both-widths) explains.
- It loads no installed package while it runs, as [The warm-up](#the-warm-up) explains.
- Its `play` function passes, if it has one. This function uses the component as a user would and checks what happens. A component that does something needs such a story, which is left to the review.

The linter refuses what would weaken a story: the tag `!test`, any setting of the accessibility check, and the lists that hide a story from Storybook.

The stories of one file share a page. The preview takes back what a story changed on the root element, and a story keeps a choice of theme in memory. A play function makes what it changes itself, such as a router or a store of choices, and hands it to `mount`, so that a story can run again on the same page. Only two stories use the real `localStorage`, and they empty it before and after.

A story draws no more than it needs, because each wait of a `play` function ends after one second and looks at the whole page again and again meanwhile, which leaves a busy computer too little time to draw a long page.

Every story runs twice on one page, and both runs have to pass. State that is made once, when the file loads, is as the first run left it when the second one starts, so a story that depends on it fails. This is no second chance: it can only add a failure, and one in the first run stays a failure.

## Both widths

In the first run of a story the window is 1200 pixels wide, and in the second one 320. The whole story runs at both widths, with its `play` function and the accessibility check, so **a `play` function has to work at both.** The message of a failure names the width of the window. An error that both runs share is printed once, with the width of the first, and is marked `(initial run, 1st repeat)`. A failure in the second run alone comes either from the narrow window or from something that the first run left behind.

**A large text** is a state like any other. A story takes `enlargeText` of [large-text.test-helper.ts](../../packages/web/src/theme/large-text.test-helper.ts) as its `beforeEach`, which gives the root element another font size, as a user can in the settings of the browser. `LargeText` in [bars.stories.tsx](../../packages/web/src/bars.stories.tsx) draws the [frame](0023-frame-of-the-web-app.md) with a text of 24 pixels, and `LongTextsInLargeText` in [sessions-page.stories.tsx](../../packages/web/src/sessions/list/sessions-page.stories.tsx) and in [session-page.stories.tsx](../../packages/web/src/sessions/details/session-page.stories.tsx) the list and the page of a session, and `ManyModelsInLargeText` in [settings-page.stories.tsx](../../packages/web/src/settings/settings-page.stories.tsx) the page for the settings. This differs from the real setting in one point: a `rem` in a media query keeps its 16 pixels.

**The height** is 900 pixels in both runs. No check asks a page to fit it, because most pages scroll. A story that promises it says so itself: `SessionInView` in [app.stories.tsx](../../packages/web/src/app.stories.tsx) draws the page in its whole frame, and fails when the [page of a session](0016-session-pages.md#the-page-of-a-session) with both of its charts has to be scrolled in the wide window. The wide font makes no line of text higher, so this holds for the font of the app too.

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
- one thing that lies over another. For what gets the focus below the header and the footer, [a story of its own](0023-frame-of-the-web-app.md) goes through a long page with the Tab key, down and back up;
- what fits at 320 and at 1200 pixels but not at a width between them, which takes a break point. A story that gives a part [a place of its own width](0010-web-app.md#narrow-screens) holds this for that part;
- what a story shows only for a while, such as a menu that its `play` function closes again. A story that ends with the menu open shows it to the check;
- what appears only after the story has ended, so the `play` function of a story that loads something has to wait for it.

[both-widths.ts](../../packages/web/.storybook/both-widths.ts) does this for the component tests, which load it before the stories. Storybook sets a width of its own when a test starts, so the preview has to set that of the run afterwards. It does so only when `both-widths.ts` has asked for it. In Storybook's interface nobody does, and there the user sets the width. The stories in [window-fit.stories.tsx](../../packages/web/src/window-fit.stories.tsx) test with made-up elements what the check finds, and are left out of the interface. [both-widths.test.mjs](../../both-widths.test.mjs) holds that every run of a story is held to it.

## A wide font

The component tests draw every story in a wide font and not in [the font of the app](0010-web-app.md#the-font). When the app still used the font of the system, a table of numbers fitted into the narrow window on a Mac and was 10 pixels too wide on the Linux runner of the code workflow. The app now brings its font, but some of its text can still appear in another one: letters that the font lacks, and everything when its file cannot be loaded. A size therefore has to hold in a font that is wider than that of the app.

[wide-font.css](../../packages/web/.storybook/wide-font.css) names the fonts, and `both-widths.ts` loads it. It holds only names of fonts that a computer may already have, so nothing is loaded from anywhere, and it ends in `sans-serif`, so that a computer without them still draws something:

- **On macOS** it is Verdana, which comes with the system. It is one of the widest fonts in common use.
- **On the Linux runner** it is most likely DejaVu Sans, whose digits are as wide as those of Verdana. This is not known for sure: it follows from the width of the table that did not fit, and no log names the font.

This has a cost: the component tests do not draw the font of the app. Storybook's interface and the [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) do. No story therefore shows a fault that only a narrower font has, such as a line that breaks at another place.

Whoever writes a story does nothing for this, but has to know two things. A width or a place that a `play` function compares comes from the wide font, and differs a little from one computer to another. It is therefore compared with another element, never with a number of pixels. And a text that fits by a few pixels in one font is no proof for the next, so what holds many digits needs a layout that gives way.

## The warm-up

Vitest stops each run of a story after 15 seconds, its limit for a test in a browser. Storybook loads the client of React DOM and the accessibility check only when a story first needs them. Together they are about 9 MB, and every file of stories has a page of its own that loads them anew. On a very busy computer, this loading alone brought the first story of a file to the limit.

[warm-up.ts](../../packages/web/.storybook/warm-up.ts) therefore runs an empty story, with the accessibility check, before the stories of each file. By the first story, everything is loaded. Vitest sets no limit for this file, so a slow computer only makes the run longer. An error in it fails every story of the file. Vitest does not stop a warm-up that hangs either: in CI, the limit of five minutes for the job does, and on a computer the user has to.

[late-packages.ts](../../packages/web/.storybook/late-packages.ts) holds the stories to this. It fails a run in which the browser loads anything of an installed package, however fast that was. A package that a story waits for therefore shows every time, and not only on a busy computer. A load that no story waits for counts in the run in which it arrives, which can be the run of another story, and it is missed when it arrives after the last one. The message names the files that were loaded. The way out is to have the warm-up load them, for a package of the app with an `import` in that file. The app's own files may be loaded at any time. A run that has already failed for another reason is not checked, because Storybook then loads more to report a problem with the accessibility. [late-packages.test.mjs](../../late-packages.test.mjs) tests the check.

## The packages that the browser loads

The configuration lists the installed packages that the browser loads, in `LOADED_PACKAGES`. Vite would otherwise find them during the first run and load the page anew, which breaks the tests that are running. The option `noDiscovery` keeps it from doing so. A package that is missing in the list therefore never breaks only some runs: either the stories fail in every run, or they pass without it.

`storybook.lock` in `.storybook/` is written by Storybook when it first runs, and asks to be committed. It holds the version and the time of that run.

## The browser

`npm run browser:install` downloads the browser that belongs to the installed version of Playwright. It fetches Chromium's headless shell, and FFmpeg, which the command cannot leave out, and puts them where Playwright keeps its browsers, by default in the home folder. The variable `PLAYWRIGHT_BROWSERS_PATH` names another place, for the download and for the tests.

The packages `playwright` and `@playwright/test`, which the [tests of the whole flow](0004-workspace-and-checks.md#the-tests-of-the-whole-flow) need, have to stay on the same version, because each version asks for a browser of its own. A test at the root holds this.

## What Storybook sends and loads

Storybook reports each run of the component tests to its makers unless `disableTelemetry` is set in `.storybook/main.ts`. It is set, and [storybook.test.mjs](../../storybook.test.mjs) fails when it is not. A run of the component tests then contacts no address but its own.

The user interface of Storybook is another matter. It is a page that shows every story, in which a person can look at a component and try it by hand. `npm run storybook` starts it at `http://localhost:6006`. The script is for people only, and an agent never runs it, because the interface reaches outside the project:

- **It fetches news** from `storybook.js.org` whenever it is opened. No setting stops this: `disableWhatsNewNotifications` only hides the notice.
- **It writes to the home folder.** Its settings, and a note of each interface that is running, go to the folder `.storybook` there.

The script turns off what can be turned off. With `--no-version-updates`, Storybook does not ask for newer versions, and `disableTelemetry` holds for the interface as well. With `--host 127.0.0.1`, no other machine can reach it. Storybook would choose this address by itself too, but the script does not depend on that. A variable `SBCONFIG_HOSTNAME` in the environment would win over it. The same test holds the text of the script. No test starts the interface.

The button in the interface that runs the tests does not work in this project. The addon looks for a configuration of Vitest under another name than `vitest.component.config.mjs`, so the tests run only from the command line.
