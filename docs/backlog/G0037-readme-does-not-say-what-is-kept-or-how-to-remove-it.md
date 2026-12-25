---
id: "G0037"
area: Product
summary: "The README does not say that the history keeps some text of the sessions for good, nor how to remove the history and the command."
priority: C3
foundBy: Recruit
createdAt: 2026-12-25T23:39:52Z
---

# The README does not say what is kept or how to remove it

## Impact

A prompt can hold something private. A user does not learn that claude-lens keeps the first one of each session, also after Claude Code has deleted its own transcript. Somebody who wants to be rid of the tool has to find out alone how. Only the user can read the folder, and `README.md` names it, so the impact is limited.

## Details

`README.md` says that the history is saved in `.claude-lens` in the home folder and stays there when the server stops. It says nothing of these points:

- **Text is kept.** The history holds the initial prompt of a session, its titles, its recaps and the descriptions of its agents, as [Session store](../design/0009-session-store.md#texts) says. [D0015](../decisions/2026-12-24.md#d0015-the-history-keeps-figures-and-a-few-named-texts) and [D0067](../decisions/2026-12-24.md#d0067-the-history-keeps-the-description-of-an-agent) decided this, so the keeping is not in question. In a trial with a made-up session, the first prompt and the titles stood in `history.db` word for word.
- **How to remove the history.** With the server stopped, the folder was deleted and the server started again. This worked, and the sessions whose transcripts were still there came back.
- **How to remove the command,** which `npm link` has added for the whole computer.

## Proposed fix

Add a short section to `README.md`, such as "What it keeps, and how to remove it". It names the four kinds of text and says that only the user can read the folder. To remove everything, run `claude-lens stop` first and then delete `.claude-lens`. The sessions whose transcripts Claude Code has deleted are then lost for good. The folder may go only after the stop, because of what [Command line](../design/0014-command-line.md#what-this-cannot-tell) says about a folder that is removed while the server runs.

`npm uninstall --global claude-lens` should remove the command. Nobody has tried this, because it writes outside the project, so try it before the README says it. This can go into one change with [G0045](G0045-readme-shows-no-way-without-npm-link.md), [G0048](G0048-warnings-of-the-build-are-not-explained.md) and the sentences for `README.md` of [G0035](G0035-bite-is-explained-nowhere-a-user-looks.md), [G0036](G0036-cost-does-not-say-what-it-is.md) and [G0038](G0038-message-names-settings-but-no-file.md).
