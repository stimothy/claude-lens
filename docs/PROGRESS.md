# Progress

This file shows where work stands right now, for humans and AI agents alike.
It holds only current, unfinished work.
Work that lands leaves this file in the same pull request that lands it.
It is not a changelog or a history.

## In progress

This section lists work being done now.

- The first series of the product is being built: a thin slice from a transcript on disk to a chart on the screen, in the fifteen changes that study [S0001](study/S0001-product-architecture-and-roadmap.md) lists. The workspace with its checks, the model catalog, the database, the reading of transcript rows, the session store with its second migration, the following of transcript files, the frame of the web app and the turning of transcript rows into what the history keeps have landed. The service of the ingestion, which follows the files and saves what they hold, is next.

## Waiting on the Commander

This section lists work that needs a decision or input from the Commander.

- Question [Q0008](questions/Q0008-left-over-copies-of-removed-text.md) asks whether the history also removes the rare copies of a removed text that stay in the database file. Nothing waits for the answer.
- The history has never read a copied transcript, a rewind or an agent that started an agent. Before the tool first saves real sessions, the Commander is asked to make one of each in a throwaway session: branch a session, rewind one, and have an agent start an agent. Gaps [G0005](backlog/G0005-turn-index-after-a-rewind.md) and [G0010](backlog/G0010-copies-of-a-transcript.md) wait for what these show.
- The script `npm run storybook` has never been started, because an agent may not start it. The Commander is asked to run it once and to say whether Storybook's interface opens at `http://localhost:6006` and shows the stories. The button in it that runs the tests is known not to work, as [Web app](design/0010-web-app.md) says.

## Up next

This section lists work that is ready to start, in the order it should be picked up.

- The script that updates the model prices can be built now that the model catalog exists. [Pricing](design/0005-pricing.md#the-rules-of-the-file) says how the file has to be written.
- The second milestone, with the look, the themes and the settings page, follows the first series and gets a study of its own.

## Blocked

This section lists work that cannot start or continue because of something other than the Commander, together with what blocks it.

Nothing right now.
