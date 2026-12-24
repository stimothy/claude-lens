# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The first series of the product is being built: a thin slice from a transcript on disk to a chart on the screen, in the fifteen changes that study [S0001](study/S0001-product-architecture-and-roadmap.md) lists. The workspace with its checks, the model catalog, the database, the reading of transcript rows, the session store, the following of transcript files and the frame of the web app have landed. The place in the history for the further facts is being built.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0004](questions/Q0004-use-of-an-existing-data-folder.md) asks whether the tool may use a data folder that already exists. The change that adds the HTTP server waits for the answer.
- Question [Q0005](questions/Q0005-description-of-an-agent.md) asks whether the history keeps the description that Claude writes for each agent. The change that first saves sessions needs the answer, because what is not stored is lost when Claude Code deletes a transcript.
- Question [Q0006](questions/Q0006-overwriting-deleted-content.md) asks whether the database overwrites what it deletes, and whether a stored prompt may be replaced. The change that first saves sessions needs the answer.

- Question [Q0007](questions/Q0007-interface-of-storybook.md) asks whether Storybook's own interface may be used, although it fetches news from its makers and writes to the home folder. The second milestone needs the answer, because its drafts are to be shown there.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The script that updates the model prices can be built now that the model catalog exists. [Pricing](design/0005-pricing.md#the-rules-of-the-file) says how the file has to be written.
- The second milestone, with the look, the themes and the settings page, follows the first series and gets a study of its own.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

Nothing right now.
