---
id: "S0002"
title: Look, themes and settings
description: "How the second milestone brings the visual design, the logo, the final colors in eight sets and a page for the settings, starting with drafts from which the Commander picks."
createdAt: 2026-12-26T06:38:54Z
updatedAt: 2026-12-26T07:09:48Z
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

**What each draft shows.** Three drafts, each a whole look with made-up sessions. A draft is a set of colors in all eight versions, a type and spacing, a header and footer with a logo, the list, the page of a session with its charts, the notices, and the page for the settings. Each also has one picture that looks ahead to the third milestone, as [Risks](#risks-and-out-of-scope) explains.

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

A font of its own would need a file in the project, and an icon library a package. Both are the Commander's to allow, so questions 2 and 3 ask before the drafts are drawn.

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

**Where a choice on the page is kept.** The study weighed three places, and question 9 puts them:

| Place | What it gives | What it costs |
| --- | --- | --- |
| The browser, as today | The first script reads it before anything is painted, and it works when the server is gone | Each browser and each port has its own choice |
| The tool's settings file | One choice for every browser and port | The tool would write a file that the user writes by hand, and a slip in it stops the start. A write needs a route that changes something. The first paint would have to wait for the server or flash in the wrong theme, unless the server writes the choice into the page. Nothing can be chosen while the server is gone |
| Both, with the browser as a copy | One choice, and no flash after the first visit | All of the above, and a rule for when the two differ |

Two flaws of the browser are small. A tab that is open already does not follow a choice made in another, which the browser's `storage` event mends within the existing port `ThemeChoices`. And a new port is rare.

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
| 6. `feat:` Final colors and type | Puts the eight sets, the fifth line color, the type and the sizes into the theme | `theme/`, `look/` | The pick |
| 7. `feat:` Frame, logo and notices | Final header and footer, logo, icon of the tab, the look of the notices, a story at a text size of 24 pixels. Closes G0029 | `frame/`, `connection/`, `reading/`, `index.html`, `app.stories.tsx`, `end-to-end/` | 6, question 13 |
| 8. `feat:` List of sessions | The list as picked, and what both pages share. A least cost below a cent gets the digits it needs. Closes G0031 and Q0012 | `sessions/list/`, the files beside it, `figures/` | 6, question 4 |
| 9. `feat:` Page of a session | The facts, the tokens and the charts as picked. Closes Q0013 | `sessions/details/`, `charts/` | 6, questions 4 and 5 |
| 10. `feat:` Page for the settings | The page, its link in the header, the choices of the theme in their final place, and tabs that follow each other. Brings the roadmap up to date and removes this study | `settings/`, `api/`, `theme/`, `frame/`, `routes.tsx` | 4, 7, 8 and 9, question 9 |

**At the same time** can be built: 2, 3 and 4, which share no file of the code, and later 7, 8 and 9. Changes 8 and 9 both edit [Session pages](../design/0016-session-pages.md), so the second to merge rebases its text. Change 8 keeps the shared files of `sessions/`, and change 9 stays in its folder. When the pick needs a change of what these files do, change 9 waits for change 8.

**Without the Commander's pick** go changes 1 to 5. Changes 1 and 2 need no answer at all, so work can start at once.

## Questions

The Commander's come first, in the order in which they are needed. The first six can be answered in one line, such as "1A, 2A, 3A, 4A, 5A, 6A", and 7 and 8 once the pictures are there. The priorities take the start of this milestone as the current work.

All of them are logged. Questions 1 to 3 are [Q0015](../questions/Q0015-drafts-of-the-look-and-what-they-may-use.md), and question 6 is [Q0016](../questions/Q0016-what-is-read-of-the-settings-of-claude-code.md). Questions 4 and 5 answer points of [Q0012](../questions/Q0012-look-of-the-list-of-sessions.md) and [Q0013](../questions/Q0013-look-of-the-page-of-a-session.md), and add no question of their own. Questions 7 and 8 are [Q0017](../questions/Q0017-which-draft-and-which-logo.md). Questions 9, 10 and 12 are [Q0018](../questions/Q0018-where-a-choice-on-the-settings-page-is-kept.md), [Q0019](../questions/Q0019-default-auto-compact-window-in-the-catalog.md) and [Q0021](../questions/Q0021-whether-the-drafts-of-the-look-are-merged.md), and question 11 is settled. Question 13 is small to undo, so the Forgemaster of change 7 decides it and reports it.

### Before the drafts, for the Commander

**1. What should the drafts be?** R1, P2. Change 5 needs to know what to draw, and a draft in a direction that the Commander dislikes is wasted.

- **A. The three above:** Quiet, Instrument and Bold. They differ in layout as well as color, so the choice tells much about taste.
- **B. Only two of them,** which the Commander names. It is quicker, with less to choose from.
- **C. The three, and one follows a product whose look the Commander likes,** which they name. It is the surest way to a look that pleases.

Recommendation: A, or C if a product comes to mind.

**2. Does the tool bring a font of its own?** R1, P2. The font decides much of a look, so the drafts must be drawn in the right one. Any new font is the Commander's to allow.

- **A. No, the system's font,** as today. Nothing is added, and text looks native. The pages look slightly different on each system, and the drafts differ less in character. A font can still come later.
- **B. Yes, one open-source font as files in the project.** The tool looks the same everywhere and more like a product of its own. It costs a download, its license text in the repository and a somewhat slower first view. The Quartermaster would name the font and its license for a second yes.
- **C. Only in one draft,** to see whether it is worth it. The download happens for the drafts alone, and the pick decides.

Recommendation: A. The effect can be judged on real pages later, and nothing has to be undone then.

**3. Where do small icons come from,** such as one for the settings or for light and dark? R1, P2.

- **A. The project draws the few that it needs,** in the way of the logo. This fits up to about ten simple icons.
- **B. A package of icons, such as `lucide-react`.** They are drawn by designers and match each other, for one more dependency to keep up to date.
- **C. No icons, only words.** This is the clearest for everyone and takes the most room in a narrow header.

Recommendation: A.

**4. Do the points on behavior stay as they are built?** R1, P3. This answers eleven points of Q0012 and Q0013 at once, and changes 8 and 9 need it. As built, the list comes in pages of 50, is always in the true order, changes at once and without a sign, and shows the start and the last activity but no ID and no length. The button that stops the server asks first. After a stop, a page keeps its figures and goes on by itself when claude-lens is started again. "Try again" shows no sign while it asks. While a page is cut off, each session says "Not known whether it runs". The page of a session names the time from the start to the last activity, pauses included.

- **A. All stay.** Nothing has shown that one of them is wrong.
- **B. All but the ones that the Commander names,** such as "4B: Q0012 11B".

Recommendation: A.

**5. What is the tab of a session called?** R1, because it is about privacy, and P3. This is point 3 of Q0013. A browser keeps the names of tabs in its history, and may copy them to the servers of its maker.

- **A. The first eight characters of the session ID,** as today. Nothing of a session leaves the page.
- **B. The title of the session.** Tabs are easier to tell apart, and the browser's history then says what each session was about.

Recommendation: A.

**6. What may the tool read of Claude Code's settings?** R1, because the file can hold secrets, and P2. Change 4 needs it. The answers are readable for any program on this computer, as all answers of the server are.

- **A. The fields on auto-compact in the user's own settings file,** and nothing else of it. The page then says what the user has set, and that a project, an administrator, a flag or a variable can override it.
- **B. Also the settings files of each project and of an administrator.** This is right in more cases. The tool would then open files in every project folder that the history names, outside the folder of Claude Code.
- **C. Nothing.** The page shows only the context window of each model, and leaves the wish about auto-compact unmet.

Recommendation: A.

### With the drafts, for the Commander

**7. Which draft does the tool get?** R1, P2 once the drafts are there. Changes 6 to 10 wait for it.

- **A, B or C. One of the three drafts.** Parts of another can be named with it, such as "B, with the header of A". The sheets name the parts.
- **D. None.** One sentence on what is missing starts one more round.

The Quartermaster adds its recommendation when the drafts exist.

**8. Which logo?** R1, P2 once the drafts are there. Change 7 waits for it.

- **A, B or C. One of the three,** whatever draft it came with.
- **D. A drawing of the Commander's own,** as an SVG file.

The Quartermaster adds its recommendation when they exist.

### For the Quartermaster

**9. Where is a choice on the page for the settings kept?** R3, P3. Change 10 needs it. The options are **A.** the browser, as today, with open tabs that follow each other, **B.** the tool's settings file, and **C.** both. [The page for the settings](#the-page-for-the-settings) has what each costs. Recommendation: A. It confirms D0116, needs no route that changes something, and leaves the user's file to the user. If the tool later gets a setting that the server itself needs, such as the one of [D0028](../decisions/2026-12-24.md#d0028-the-browser-opens-when-no-page-is-open), the writing of the file is decided there.

**10. Does the tool know the window that Claude Code uses when nothing is set?** R3, P3. Change 4 needs it. The notes of the first study say 400,000 tokens for current models with a context window of 1 million. **A.** The catalog holds this figure for each model for which Claude's documentation gives one, and the page says "Claude Code's default" with the day it was read. It can be out of date after an update of Claude Code. **B.** The page says only that nothing is set. That is never wrong, and tells most users nothing. Recommendation: A, because the third milestone draws this window as a line in a chart. A model without a figure says that the default is not known. The script that updates the prices, which waits as a draft, must keep the new field.

**11. How is it checked that colors can be told apart?** Settled by [D0119](../decisions/2026-12-26.md#d0119-a-test-holds-that-the-colors-of-a-set-can-be-told-apart): a test fails below a distance of 15, as [The colors](#the-colors) describes.

**12. Are the drafts merged?** R3, P2. Change 5 needs it. **A.** They stay on a branch that is deleted after the pick. The Commander then looks at them in a folder that the Quartermaster prepares. **B.** They are merged as stories and removed later. The Commander finds them in the normal checkout, for three times the review and an exception in the test on colors, which only the Commander could allow. Recommendation: A.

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
