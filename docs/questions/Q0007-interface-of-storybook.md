---
id: "Q0007"
area: Security
question: "May Storybook's own interface be used on this project, although it fetches news from its makers and writes to the home folder?"
rank: R1
priority: P3
raisedBy: Forgemaster
createdAt: 2026-12-24T13:20:25Z
---

# The interface of Storybook

## Context

The Commander asked for components that are built in Storybook. Each story runs as a component test, and such a run contacts nothing, as D0062 records. Storybook also has an interface of its own, a page that shows every story, which a person opens to look at a component and to try it by hand. D0030 has the Commander pick the look from drafts shown in Storybook, when the second milestone opens. The change that set Storybook up found that this interface does two things the project otherwise avoids.

## Details

The command `storybook dev` fetches news from `storybook.js.org` whenever the interface is opened. No setting stops it: `disableWhatsNewNotifications` only hides the notice. It also asks for newer versions unless it is started with `--no-version-updates`, and it writes a settings file to the folder `.storybook` in the home folder. `storybook build` writes that file too. The tool itself is not affected: the web app and the server contact nothing, whatever the answer. The project has no script that starts the interface, and an agent never starts it, because an agent does not go outside the project. Only the Commander decides which outside calls and which writes outside the project are accepted, so the question is the Commander's alone. The answer is needed before the second milestone opens, because its drafts are to be shown in this interface.

## Options

- **A. A script for people, as Storybook is.** `npm run storybook` starts the interface with the check for newer versions turned off. It still fetches the news and writes its settings file. Agents still never start it. The Quartermaster suggests this option, because the calls go to the maker of a development tool, as with npm itself, and D0030 already has the drafts of the look shown in this interface.
- **B. A script only if the news can be stopped.** A Forgemaster first tries whether an experimental hook of Storybook keeps the interface from fetching the news. The script is added only if it does. The settings file in the home folder remains.
- **C. No script.** The project stays as it is. A component is looked at in the running web app, and in the pictures that a later test of whole flows can take. The drafts of D0030 then need another place.
