---
id: "S0002"
title: Look, themes and settings
description: "How the second milestone brings the visual design, the logo, the final colors in eight sets and a page for the settings, starting with drafts from which the Commander picks."
createdAt: 2026-12-26T06:38:54Z
updatedAt: 2026-12-26T10:35:44Z
---

# Look, themes and settings

## Request

The Commander, who leads the project, asked for the whole tool in one request. The first milestone of the [roadmap](../design/0017-roadmap.md#2-look-themes-and-settings) is built, with a look that is plain on purpose. The second gives the tool the look that every later page builds on. These are the Commander's words on it:

<!-- markdownlint-disable -->
> The ui should have a sleek proffesional look that makes users want to be on it
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> it should support light/dark themes with a default, protan, deutran, and tritan color visions theming
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> There should be a settings page to track this stuff
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> There should be a header and footer to the webpage and a cool logo for the tool shown in the ledger and browser tab
<!-- markdownlint-restore -->

<!-- markdownlint-disable -->
> It should also be able to look at and map things such as auto compact configurations where possible
<!-- markdownlint-restore -->

The roadmap reads "ledger" as the header. Every page also has to work in a window 320 pixels wide ([D0069](../decisions/2026-12-24.md#d0069-every-page-of-the-web-app-works-in-a-window-320-pixels-wide)).

The milestone is done when four things are true:

- The Commander has picked a look and a logo from drafts, and every page has them.
- Each of the eight color sets is checked by calculation and not only chosen by eye.
- A page for the settings exists. It holds the theme and the color vision, and shows the auto-compact window, the size of the context window and the size of the database.
- The open questions on the look, Q0012 and Q0013 in the [questions log](../QUESTIONS.md), are answered.

This study chooses no look. Taste is the Commander's alone, and [D0030](../decisions/2026-12-24.md#d0030-the-commander-picks-the-look-from-drafts) already settles that it is chosen from two or three drafts in Storybook, the program that shows each part of the web app by itself.

## Current state

**The look.** The colors stand in one place, [theme.css](../../packages/web/src/theme/theme.css), in [eight sets](../design/0010-web-app.md#the-theme): light and dark, each with the default colors and with those for protan, deutan and tritan vision. Everything else about the look is spread over eleven other style sheets, which write their distances, corners and font sizes as plain figures. The tables and the buttons are styled twice (G0043 in the [backlog](../BACKLOG.md)). No style sheet names a font but `theme.css`, which asks for the font of the user's system.

**The frame.** The [header](../design/0010-web-app.md#the-frame) holds the name of the tool as a link, the two lists for the theme and the colors, and the button that stops the server. The footer is one sentence. The notice of a lost connection stands above every page. There is no logo, and the tab of the browser has no icon.

**The pages.** The [list and the page of a session](../design/0016-session-pages.md) are built with the first option of every point in Q0012 and Q0013. A line on both that unfolds says what BITE and Cost mean.

**The checks.** Each story, which shows one state of a part, runs as a test [in a wide and in a narrow window](../design/0018-stories-and-component-tests.md#both-widths). One story measures the contrast of every color in all eight sets. A test refuses a color in any style sheet but the theme. G0008 lists what these do not see, above all whether the colors of a set can be told apart by the people it is for.

**What the page may load.** Only [files of its own build](../design/0010-web-app.md#nothing-from-outside), under a content security policy. A check of the built page knows every element and attribute that the page may hold. Both already allow an icon: the policy has `img-src 'self'`, and the check allows a `<link>` with `rel` and `href`.

**The settings.** The tool's [settings file](../design/0006-database-and-configuration.md#the-settings) holds only the port. The user writes it by hand, the tool never does, and a wrong value stops the start. The theme is kept in the browser's `localStorage` ([D0116](../decisions/2026-12-25.md#d0116-the-web-app-is-one-page-with-real-paths-and-the-linter-lists-its-topics)). The [catalog of models](../design/0005-pricing.md#the-catalog) has the size of the context window of all 23 models, and no route tells it. Nothing reads the settings files of Claude Code.

These documents become untrue with the work and change with it: [Web app](../design/0010-web-app.md), [Stories and component tests](../design/0018-stories-and-component-tests.md), [Session pages](../design/0016-session-pages.md), [Live updates](../design/0015-live-updates.md), [HTTP server](../design/0012-http-server.md), [Session API](../design/0013-session-api.md), [Pricing](../design/0005-pricing.md), [Architecture](../design/0001-architecture.md), the roadmap, `CLAUDE.md` and `README.md`.

## Approach

The work goes in three steps. First come the parts that need no look: tidying, checks, and the server's side of the settings. The drafts are drawn beside them. Once the Commander has picked, the look is built into the product, area by area.

### The drafts

**What each draft shows.** Three drafts, each a whole look with made-up sessions. A draft is a set of colors in all eight versions, a type and spacing, a header and footer with a logo, which both stay in view while the page scrolls ([D0134](../decisions/2026-12-26.md#d0134-the-header-and-the-footer-stay-in-view-while-a-page-scrolls)), the list, the page of a session with its charts, the notices, and the page for the settings. Each also has one picture that looks ahead to the third milestone, as [Risks](#risks-and-out-of-scope) explains.

**The drafts differ in more than color.** Three drafts of the same layout would be a choice between paints. Each therefore takes another option of the largest open points:

| Working name | Character | The list (Q0012, point 1) | The page of a session (Q0013, point 2) |
| --- | --- | --- | --- |
| Quiet | Much white space, thin lines, one accent color | Named figures in a grid | All facts in a grid |
| Instrument | Dense and exact, panels, figures in columns | A table when wide, stacked when narrow | The facts at the side |
| Bold | Strong accent, large figures, clear blocks | One line of figures for each session | Four large figures first |

**What the Commander gets.** Two things, so that a problem with one does not hold up the choice:

- **Pictures**, taken with the project's headless browser. Each draft gets the same six sheets: the list, the page of a session and the settings page, in light and dark at 1200 and at 320 pixels; the eight color sets side by side; the notices; and the logo at the sizes of a header and a tab. One more sheet shows the three drafts beside each other.
- **Storybook**, to click through them. The Quartermaster prepares a folder and names the one command, `npm run storybook`. Nobody has ever started that interface, and an agent may not ([D0070](../decisions/2026-12-24.md#d0070-a-script-starts-the-interface-of-storybook-for-people-only)). The Commander is therefore asked to try it on today's stories before the drafts are ready.

**Where the drafts live.** On a branch that is never merged, in a folder `packages/web/src/drafts/`, reached only by its stories. They reuse the made-up data of the existing test helpers and the real charts. After the pick, the branch is deleted with all three drafts. The picked one is not copied into the product but built there again, with tests. The alternative is to merge the drafts and remove them later. It would put about three times the needed styles through full review, two thirds of it to be thrown away. It would also need an exception in the test that lets only `theme.css` name colors. Question 12 puts this choice.

**How the drafts are held to the rules.** The branch runs the component tests before the Commander sees anything, so a draft that fails on contrast, on the narrow window or on told-apart colors is not offered. The fonts of the pictures come from one computer, and the checks use a wide font.

### The open points of Q0012 and Q0013

Q0012 has nineteen points and Q0013 nine. The Commander should decide each only once, so the points are sorted by how they can be answered:

| Points | How they are answered |
| --- | --- |
| Q0012: 1, 4, 5, 6, 12, 13, 15, 16 and 19. Q0013: 2, 4, 5, 6, 8 and 9 | **By the pick.** Each draft shows one option of each, and its sheet names them. "Draft B, but times as in A" is a full answer. |
| Q0012: 2, 3, 7, 8, 9, 10, 11, 14, 17 and 18. Q0013: 1 | **By one answer.** They are about behavior or content, which a picture does not show. Question 4 asks whether all stay as built. |
| Q0013: 3, the name of the tab | **By itself**, because it touches security. Question 5 repeats it. |
| Q0013: 7, values under the pointer | **Not now.** The roadmap gives them to the third milestone, so the point moves to the study of that one. |

Where a draft shows an option that needs more than style, such as a table for the list, its sheet says so. Once these are answered, both questions leave the log.

### The colors

**Chosen by eye, held by calculation.** A script cannot say whether a color is beautiful, but it can say whether two of them look alike to somebody. The check simulates each kind of color vision and measures how far apart two colors then are: the plain distance in the color space Oklab, times 100, so that black and white are 100 apart. Such a calculation with today's provisional colors, made for this study, gave the following:

- **The lines of the charts are far enough apart.** The closest two of the four in any set for color blindness are 19 apart.
- **"Running" looks like a link.** In four of the six sets for color blindness, the color for success is only 3 to 6 from that for links and buttons. Nothing checks this today.
- **The default set is no help for those who have not chosen.** With deutan vision, its success and error are 1 apart in the light theme. A color must therefore never be the only sign.
- **There is room for more lines.** Five colors that keep the needed contrast can be at least 24 apart in every set, and six at least 21.

**The rules that follow.** The sets grow from four colors for lines to five, because the third milestone draws [five kinds of token](../design/0016-session-pages.md#the-page-of-a-session). Within each of two groups, any two colors are at least 15 apart for the vision that the set is for: the five lines, and the four colors for success, warning, error and links. [D0119](../decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart) settles how this is held: a set for tritan vision holds under two models of that vision, each set for color blindness also holds without a simulation, and every color of the theme is in a group or on a named list with its reason. Contrast stays as it is checked now. Every state has a word or a shape beside its color, as "Running" and the dashed line have today. A line in a chart has its name beside it and not only in a legend.

**G0008 closes with this.** The test on colors also reads `.tsx` files, colors inside a block such as `@media`, and names written with an escape. The distances get a test of their own. What stays open is whether real people with each kind of vision agree with the calculation.

### The type, the font and the icons

The distances, corners and font sizes become named values in one file beside the theme, as the colors are. A small topic `look` holds the pieces that every page shares: the button, the field with a list, the box of a notice and the common rules of a table. This changes nothing that a user sees, needs no pick, and makes the final look a matter of few files. It closes G0043.

A font of its own needs files in the project, and an icon library a package. The Commander has allowed both: each draft is drawn in an open-source font of its own, of which the picked one stays ([D0121](../decisions/2026-12-26.md#d0121-each-draft-of-the-look-has-a-font-of-its-own-and-the-pick-decides-which-one-stays)), and the icons come from `lucide-react` ([D0122](../decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react)).

### The logo and the tab

**An agent draws it, as an SVG.** This is a drawing made of a few exact shapes in a text file. It stays sharp at every size and can be changed line by line. What an agent can give is a clear geometric mark, checked at the 16 pixels of a tab. What it cannot give is the hand of a designer, or the certainty that no other product has a similar mark. The mark must not resemble the logo of Claude or Anthropic, because the tool is not theirs. Each draft brings one logo, and the three can be swapped freely. If none pleases, the Commander can hand in a drawing of their own.

**It stands in two files.** In the header it is a component that takes its colors from the theme. In the tab it is an SVG file with colors of its own, because the theme of the page does not reach the tab. It sits on a small tile of its own color, so that it shows on light and dark tabs without a style inside the file. This file becomes the one named exception to the rule that only `theme.css` names colors, and a test holds that both files have the same shapes.

**It fits the policy.** The build gives the file a name in `/assets/` and the server sends it with the right type, so neither the policy nor the check of the built page changes. Older versions of Safari may show no SVG in a tab, which was not looked up for this study, so question 13 proposes a second file as a PNG. A test of the whole flow holds that the icon loads without a violation. How a real browser draws it in a tab can only be seen by a person.

**The name of the tab** stays a point of its own, in question 5.

### The page for the settings

The page has the address `/settings` and a link in the header. It is a new topic `settings` of the web app, last in the order of topics, because no other imports it.

| Part | What it shows | What it sets | Where it comes from |
| --- | --- | --- | --- |
| Look | The theme and the color vision, with a sample of the colors | Both, at once | The browser, as today |
| Context and auto-compact | For each model its context window, the auto-compact window that applies, and what sets it | Nothing | The catalog, and the user's settings file of Claude Code |
| History | How large the database is, with its log, and that it lies in `.claude-lens` in the home folder | Nothing | The size of the two files |

**One route, `GET /api/settings`, tells the last two.** It reads and changes nothing, so it stays within the rule for `GET`. The page asks when it is shown and when it is seen again, and no event concerns it. A new server topic `claude-settings`, below `pricing` in the order of topics, answers it. The topic reads the file through a port, and takes the size of the database from the file system without opening the database.

**What the route may read and say.** Claude Code's settings file can hold secrets, such as keys in its list of environment variables. The reader takes only the fields for auto-compact, by name, and drops everything else before it hands anything on. The answer holds numbers, yes or no, and a word for the source. It holds no path, no other text of the file, and no message of an error that could quote the file. A file that is missing, broken or of an unknown shape gives an answer that says so. Question 6 asks the Commander for this, because no part of the tool reads these settings today.

**The page does not claim more than it knows.** By the notes of the first study, the window is taken from an environment variable, then a flag, then the setting for the model, then the setting for all models. Other files, of a project or of an administrator, can come before the user's. The tool sees neither a flag nor a variable of a terminal. The page therefore says "by your settings" and names in one sentence what can override it. It also says that it looked in `.claude` in the home folder, because a moved folder is not found (G0016). Three details have to be tried by the change that builds the route: what a setting does that is larger than the context window of a model, how the percentage that moves the trigger counts in, and which of these variables the settings file itself can carry.

**Where a choice on the page is kept.** The browser keeps it, as [D0139](../decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it) settles. The study weighed three places:

| Place | What it gives | What it costs |
| --- | --- | --- |
| The browser, as today | The first script reads it before anything is painted, and it works when the server is gone | Each browser and each port has its own choice |
| The tool's settings file | One choice for every browser and port | The tool would write a file that the user writes by hand, and a slip in it stops the start. A write needs a route that changes something. The first paint would have to wait for the server or flash in the wrong theme, unless the server writes the choice into the page. Nothing can be chosen while the server is gone |
| Both, with the browser as a copy | One choice, and no flash after the first visit | All of the above, and a rule for when the two differ |

The decision names what the browser costs in full, and a fourth place that this table leaves out: a store that the tool owns. A tab that is open already does not follow a choice made in another, which the browser's `storage` event mends within the adapter of the existing port `ThemeChoices`. Change 10 names that event as the one exception to the rule that pages reach each other only through the port `LiveUpdates`.

### What comes along, and what does not

**Comes along,** because the same files change: G0043 (tables and buttons), G0032 (the design document of the web app, past 300 lines), G0008 (colors), G0029 (the header at a large text size) and G0031 (a least cost below a cent). The table rules of G0043 were meant for the third milestone. They are joined now, because the look of both tables changes now.

**Stays out:** G0016 (a moved folder of Claude Code) and G0028 (work of the server at each event) change the server for other reasons. G0025 is about the time limits of stories. G0044 (folders with too many files) would move files that these changes touch. G0030 needs another answer of the server and belongs with the third milestone.

## Changes

There are ten changes. Nine are merged, and the drafts are not. The following diagram shows what has to come before what.

```mermaid
flowchart TD
    docs["1. Split the document"] --> look["2. Shared pieces and sizes"]
    docs --> colors["3. Check of the colors"]
    docs --> route["4. Route for the settings"]
    look --> drafts["5. Drafts, never merged"]
    colors --> drafts
    drafts --> pick{{"The Commander picks"}}
    pick --> theme["6. Final colors and type"]
    theme --> frame["7. Frame, logo and notices"]
    theme --> list["8. List of sessions"]
    theme --> session["9. Page of a session"]
    frame --> settings["10. Page for the settings"]
    list --> settings
    session --> settings
    route --> settings
```

| Change | What it does | Where | Needs |
| --- | --- | --- | --- |
| 1. `docs:` Split the document of the web app | Moves the stories and component tests into a design document of their own, word for word, and mends the links. Closes G0032 | `docs/`, links in `CLAUDE.md` | Nothing |
| 2. `refactor:` Shared pieces and sizes | Adds the topic `look` and the named sizes. No page looks different, which pictures before and after show. Closes G0043 | `look/`, `theme/sizes.css`, all style sheets of the web app, `eslint.boundaries.mjs` | 1 |
| 3. `test:` Check of the colors | Adds the simulation and the distances, and widens the test on colors. The distance to the color of links is held from change 6 on, because today's colors fail it. Closes G0008 but for that | `theme/` tests, `theme-colors.test.mjs` | 1, question 11 |
| 4. `feat:` Route for the settings | Adds `GET /api/settings`, its type, and the default window to the catalog if question 10 says so | `contract`, `server` | 1, questions 6 and 10 |
| 5. Drafts | Draws the three drafts and the logos, runs the checks, takes the pictures. Its branch holds the link color to the distance too | A branch of its own | 2 and 3, questions 1, 2, 3 and 12 |
| 6. `feat:` Final colors and type | Puts the eight sets, the fifth line color, the type and the sizes into the theme | `theme/`, `look/` | The pick, which is [D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts) |
| 7. `feat:` Frame, logo and notices | Final header and footer, which stay in view while a page scrolls, logo, icon of the tab, the look of the notices, a story at a text size of 24 pixels. Closes G0029 | `frame/`, `connection/`, `reading/`, `index.html`, `app.stories.tsx`, `end-to-end/` | 6, question 13 |
| 8. `feat:` List of sessions | The list as picked, and what both pages share. A least cost below a cent gets the digits it needs. Closes G0031 | `sessions/list/`, the files beside it, `figures/` | 6, question 4 |
| 9. `feat:` Page of a session | The facts, the tokens and the charts as picked | `sessions/details/`, `charts/` | 6, questions 4 and 5 |
| 10. `feat:` Page for the settings | The page, its link in the header, the choices of the theme in their final place, and tabs that follow each other. Brings the roadmap up to date and removes this study | `settings/`, `api/`, `theme/`, `frame/`, `routes.tsx` | 4, 7, 8 and 9 |

**At the same time** can be built: 2, 3 and 4, which share no file of the code, and later 7, 8 and 9. Changes 8 and 9 both edit [Session pages](../design/0016-session-pages.md), so the second to merge rebases its text. Change 8 keeps the shared files of `sessions/`, and change 9 stays in its folder. When the pick needs a change of what these files do, change 9 waits for change 8.

**Without the Commander's pick** go changes 1 to 5. Changes 1 and 2 need no answer at all, so work can start at once.

## Questions

The Commander's come first, in the order in which they are needed. Questions 7 and 8 can be answered once the pictures are there. The priorities take the start of this milestone as the current work.

The Commander has answered questions 1 to 6, 10 and 12. Questions 7 and 8 are settled by [D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts), which also answers the points of Q0012 and Q0013 that a pick answers, and question 9 is settled by [D0139](../decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it). Question 13 is small to undo, so the Forgemaster of change 7 decides it and reports it.

### Before the drafts, for the Commander

**1. What should the drafts be?** Settled by [D0120](../decisions/2026-12-26.md#d0120-the-look-is-drawn-in-three-drafts-called-quiet-instrument-and-bold): the three, "Quiet", "Instrument" and "Bold".

**2. Does the tool bring a font of its own?** Settled by [D0121](../decisions/2026-12-26.md#d0121-each-draft-of-the-look-has-a-font-of-its-own-and-the-pick-decides-which-one-stays): yes, one open-source font. "Quiet" is drawn in Inter, "Instrument" in IBM Plex Sans and "Bold" in Geist, and the font of the picked draft stays.

**3. Where do small icons come from?** Settled by [D0122](../decisions/2026-12-26.md#d0122-the-icons-of-the-web-app-come-from-the-package-lucide-react): from the package `lucide-react`.

**4. Do the points on behavior stay as they are built?** Settled by [D0124](../decisions/2026-12-26.md#d0124-the-behavior-of-the-list-and-of-the-page-of-a-session-stays-as-it-is-built): all stay.

**5. What is the tab of a session called?** Settled by [D0125](../decisions/2026-12-26.md#d0125-the-tab-of-a-session-is-named-by-the-first-eight-characters-of-its-id): the first eight characters of the session ID, as built.

**6. What may the tool read of Claude Code's settings?** Settled by [D0123](../decisions/2026-12-26.md#d0123-the-server-reads-only-the-auto-compact-fields-of-the-users-own-settings-file-of-claude-code): the fields on auto-compact in the user's own settings file, read by code of the server, and nothing else.

### With the drafts, for the Commander

**7. Which draft does the tool get?** Settled: Instrument, with two charts on the page of a session and text one step larger ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)). What follows is what was asked.

- **A, B or C. One of the three drafts.** Parts of another can be named with it, such as "B, with the header of A". The sheets name the parts.
- **D. None.** One sentence on what is missing starts one more round.

The Quartermaster adds its recommendation when the drafts exist.

**8. Which logo?** Settled: the logo of Instrument ([D0141](../decisions/2026-12-26.md#d0141-the-tool-gets-the-look-of-the-draft-instrument-with-its-logo-and-two-charts)). What follows is what was asked.

- **A, B or C. One of the three,** whatever draft it came with.
- **D. A drawing of the Commander's own,** as an SVG file.

The Quartermaster adds its recommendation when they exist.

### For the Quartermaster

**9. Where is a choice on the page for the settings kept?** Settled: the browser, as today, with open tabs that follow each other ([D0139](../decisions/2026-12-26.md#d0139-the-browser-keeps-a-choice-of-the-look-and-open-tabs-follow-it)). The setting of [D0028](../decisions/2026-12-24.md#d0028-the-browser-opens-when-no-page-is-open) is outside it, and the place of the look is weighed again when that one is built.

**10. Does the tool know the window that Claude Code uses when nothing is set?** Settled by [D0132](../decisions/2026-12-26.md#d0132-the-catalog-of-models-holds-the-auto-compact-window-that-claude-code-uses-by-default): the catalog holds it, and the page shows it as the default of Claude Code with the day it was read.

**11. How is it checked that colors can be told apart?** Settled by [D0119](../decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart): a test fails below a distance of 15, as [The colors](#the-colors) describes.

**12. Are the drafts merged?** Settled by [D0131](../decisions/2026-12-26.md#d0131-the-drafts-of-the-look-stay-on-a-branch-that-is-never-merged): no, they stay on a branch that is deleted after the pick.

**13. In which files does the icon of the tab come?** R5, P3. Change 7 needs it. **A.** An SVG and a PNG made from it with the project's browser, for browsers that show no SVG there. **B.** The SVG alone. Recommendation: A. If a browser needs a new attribute such as `type` to choose between the two, it is added to the list of the check knowingly.

## Risks and out of scope

### Risks

- **The third milestone asks more of the look than this one shows.** It brings a chart of five kinds of token, the auto-compact window as a line, marks for compactions and errors, a value under the pointer, a rail that moves the window, and a long table of calls. Each draft therefore has one picture of these with made-up figures. It is a look ahead and builds nothing. The fifth milestone shows hundreds of agents, and no set of colors can tell those apart.
- **What no test can say.** Whether the look is sleek, whether the logo is good, how the icon looks in a real tab, whether real people with each kind of color vision see what the calculation says, and how other browsers than Chromium draw a page. The first is the Commander's pick, and the rest needs a person who looks.
- **The calculation has limits.** It simulates the full form of each kind of color blindness and not the milder ones. The figures of this study were calculated with the matrices of Machado and others from 2009, written down from memory, because it used no internet. Change 3 takes the published ones. The model is known to be less sure for tritan vision, so a set for tritan vision is held under a second model as well, that of Brettel and others from 1997.
- **The page can show a window that does not hold.** Claude Code's settings and defaults change with its versions, and an override can be invisible. The words "by your settings" and the day beside a default carry this, and the page of one session makes no such claim yet.
- **Storybook's interface may not start.** The pictures are then enough for the pick.
- **Many stories change at once.** A look that touches every page changes the texts and orders that stories expect. Such an expectation changes only where the page is meant to differ, and the pull request says so.
- **A look can grow without end.** Each change after the pick is measured against the picked sheets, and a new idea becomes an item of the backlog.

### Out of scope

- Everything of the later milestones: a zoom, values under the pointer, new figures, agents, statistics and the usage limits.
- Changing a setting of Claude Code. The tool only reads them.
- Deleting or shrinking the history from the page. Showing its size was asked for, and removing it cannot be undone.
- A setting for the port on the page, a choice of language, a print layout and a set of colors beyond the eight.
- A picture of the tool or the logo in `README.md`, which nobody has asked for. It would be cheap after change 7, and is the Commander's to wish for.
