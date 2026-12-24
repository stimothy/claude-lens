# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The first series of the product is being built: a thin slice from a transcript on disk to a chart on the screen, in the fifteen changes that study [S0001](study/S0001-product-architecture-and-roadmap.md) lists. The workspace with its checks, the model catalog, the database and the reading of single transcript rows have landed. The other kinds of rows, the following of files, the session store and the frame of the web app come next. The following of files and the frame of the web app come next.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0004](questions/Q0004-use-of-an-existing-data-folder.md) asks whether the tool may use a data folder that already exists. The change that adds the HTTP server waits for the answer.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The script that updates the model prices can be built now that the model catalog exists. [Pricing](design/0005-pricing.md#the-rules-of-the-file) says how the file has to be written.
- The second milestone, with the look, the themes and the settings page, follows the first series and gets a study of its own.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

Nothing right now.
