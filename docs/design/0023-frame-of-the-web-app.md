---
id: "0023"
title: Frame of the web app
description: What stands around every page of the web app, how its header and footer stay in view and hide nothing, and where the logo, the icon of the tab and the small icons come from.
createdAt: 2026-12-26T11:57:44Z
updatedAt: 2026-12-26T18:59:17Z
---

# Frame of the web app

Every page of the [web app](0010-web-app.md) stands in the same frame: a header at the top of the window and a footer at its bottom. The code is the topic `frame` in `packages/web/src/frame/`.

`framedRoutes` in the topic `frame` takes the pages and puts them into the frame. The frame stays when a page fails: an error page takes the place of the page, and the browser's console holds the error. An address that belongs to no page gets a page that says so.

## The header and the footer

The header is a dark bar with the logo and the name of the tool, which lead to the first page. Beside them stand the links to the sessions and to the [settings](0024-page-for-the-settings.md), of which the one to the page that is shown is marked with a color and a line. On the page of a session neither is. At the end of the bar stand a button that opens the [choices of the theme and of the color vision](0024-page-for-the-settings.md#the-look) in a menu, and the button that stops the server. In a window narrower than 40rem, the link to the settings shows its icon alone, and the one to the sessions is left out, because the name leads there too. The footer is a thin line that says how the reading goes, and that the tool runs only on this computer. The frame takes from `routes.tsx` what it shows without knowing it: the button for the stop, the [notice of a page that gets no updates](0015-live-updates.md#when-the-server-is-gone), which stands as a line below the bar, and the [state of the reading](0015-live-updates.md#the-state-of-the-reading).

**Both stay in view** while a page scrolls ([D0134](../decisions/2026-12-26.md#d0134-the-header-and-the-footer-stay-in-view-while-a-page-scrolls)). They take their room in the page, so its end can be scrolled above the footer. In a window 320 pixels wide, the header is 44 pixels high and the footer 29, and the longest notice makes the header 126. Nothing may come to rest behind them: `useRoomForBars` measures both and tells the browser with `scroll-padding-block` how much of the window they take. Whatever the browser then scrolls to, such as a link that gets the focus, stops between them. It measures them again whenever one changes its height. What stands on the bar itself is always in view, so the style sheet leaves it out of this room, and the page stays where it is when the Tab key reaches the bar.

A bar can also grow while nobody scrolls, as the header does when the notice appears. It then covers what stands beside it. A page at its very top is pushed down instead, so that its lowest lines go behind the footer or out of the window. When either hides a link or a field in the page that has the focus, that is scrolled back between the bars. Nothing else moves the page: not when the user has scrolled the link away before, nor when nothing in the page has the focus. A text can therefore be covered by the notice until the user scrolls.

**The menu of the theme** begins below its button, also when the bar has two lines, and ends inside the window. In a low window, such as at a strong zoom, it scrolls in itself. Where less than 5rem is left below the button, it takes the whole height of the window and covers the bar, because reaching every choice counts more. Its place comes from the style sheet alone, with `position-area`. The oldest browsers that the app [supports](0010-web-app.md#the-theme) do not know this property, Chrome, Firefox and Safari alike. In a browser without it, the menu begins below a bar of one line, and higher by what is missing where less than 5rem is left there, so it ends inside the window too. The browser of the tests knows the property, so the test of the whole flow has it apply the rule for the others. The browser closes the menu with Escape and when the user presses elsewhere, and `ThemeMenu` closes it when the focus moves elsewhere. It stays open when the focus only leaves the window. The question before a stop needs none of this, because the browser keeps a `dialog` inside the window and the focus inside the `dialog`.

**What has the focus in the bar** is outlined in `bar-mark` and not in `focus`, which has a contrast of only 1.6 to 2.7 on the bar in the light themes. The rule names only what stands on the bar itself, the links to the pages among it. The menu and the question before a stop open from the bar but stand on the ground of a page, where `bar-mark` could not be seen, so they keep `focus`. A story puts the focus on each of them in all eight sets, and fails when an outline has less than 3 to 1 on what it stands on.

## The pages in it

To add a page, write a component in the folder of its topic and give it an address in `routes.tsx`. An address to which the header leads stands in `addresses.ts` of the topic `frame`. The component renders exactly one `Page`, which takes the title and sets both the main heading and the title of the browser's tab. What stands beside the heading without belonging to its text, such as the mark of a running session, is handed in with `beside`. A page whose title does not belong into the browser's history hands in another name for the tab with `tabName`. The file `index.html` holds no title, because the browser would show that one instead.

A new page begins at its top, and "Back" leads to the place in the page that the user had left. React Router does this, with its component `ScrollRestoration` in the frame. It keeps the places in the browser's `sessionStorage`, which belongs to one tab and ends with it. A page that asks the server anew shows its older answer meanwhile, so the place is there at once. After the page is loaded anew no answer is held, so the page begins at its top.

## The logo and the icon of the tab

The logo is a ring with a scale, in which three bars rise. It was drawn for this project and must not come to resemble the logo of Claude or Anthropic, because the tool is not theirs. In the header it is the component [Logo](../../packages/web/src/frame/logo.tsx), which takes its colors from the theme. It has no name there for a screen reader, because the name of the tool stands beside it. Where it stands alone, it needs its property `name`.

In the tab of the browser it is a file, [tab-icon.svg](../../packages/web/src/frame/tab-icon.svg), because the theme of the page does not reach the tab. There it stands on a small dark tile, so that it shows on light and on dark tabs. The colors in this file are the one exception to the rule that only `theme.css` names colors. The test [tab-icon.test.mjs](../../tab-icon.test.mjs) holds that they are those of the bar in the light theme, and that the file has the shapes of the component.

Older versions of Safari show no SVG in a tab, so the same icon comes as a PNG of 32 by 32 pixels too. `index.html` names both with their types, by which a browser chooses. **After a change of the logo,** change the shapes in both the component and the SVG, run `npm run icon:make`, and commit the new `tab-icon.png`. The script draws the SVG in the [browser of the component tests](0018-stories-and-component-tests.md#the-browser), which has to be installed. The build does not do this, because it would then need a browser. A story draws both files and fails when a pixel differs by more than an edge can that another computer draws in its own way.

A test of the whole flow loads both files from the server as images, under [the policy](0010-web-app.md#nothing-from-outside). The browser of the tests has no tabs, so how the icon looks in one, and which of the two files a browser takes, can only be seen by a person.

## The icons

The small icons, such as that of the stop, come from the package [`lucide-react`](https://lucide.dev), in version 1.96.0 ([D0122](../decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react)). It is under the ISC license, and some of its icons, which come from the project Feather, are under the MIT license. An icon is imported by its name, so the build takes only those that are used, which is about 1 KB for each. They are drawn by React as an SVG in the page and load nothing.

**An icon is never the only sign of something.** It stands beside a text, or what is pressed has a name for a screen reader. `BarButton` and `BarLink`, the button and the link of the bar, demand such a name, and the accessibility check fails for a button without one. Where the icon can stand alone, both also hand the name to the browser as the `title`, which shows it when the mouse rests there. In a window narrower than 40rem, the button for the stop and the link to the settings show their icons alone, and the one for the theme always does. No check notices an icon that stands alone in a text that nobody can press, so this is left to the review. An icon takes the color of the text around it and is sized in `rem`, so it grows with the text.
