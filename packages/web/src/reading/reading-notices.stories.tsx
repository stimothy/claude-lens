import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor } from "storybook/test";

import { NoAnswerError, READING_STATE_KEY, ServerAnswers, ServerFailureError } from "../api";
import { ApiInMemory } from "../api/api-in-memory.test-helper";
import { aFailure, anExcerpt, aReading } from "../api/reading-state.test-helper";
import { heldAnswers } from "../api/server-answers.test-helper";
import { Formats } from "../figures";
import { LiveUpdatesInMemory } from "../live/live-updates-in-memory.test-helper";
import { ReadingNotices, ReadingNoticesProps } from "./reading-notices";
import { FollowingProblem, ReadingState } from "@claude-lens/contract";

const LONG_NAME: string = "a".repeat(200);
const PANEL = "State of the reading";
const SINCE: string = aFailure().time;

/** What the reading does, one state after the other, in a panel. Once it has caught up, nothing shows and takes room. */
export const EveryActivity: StoryObj<typeof ReadingNotices> = { play: expectEveryActivity };

/** Everything that can be wrong with the files, unfolded, with the longest names. */
export const EveryProblem: StoryObj<typeof ReadingNotices> = { play: expectEveryProblem };

/** A list that the server has cut, and one thing in each other list. */
export const CutList: StoryObj<typeof ReadingNotices> = { play: expectCutList };

/** Errors that kept the server from telling the pages of a change. It tells how many there were, and only of the last. */
export const PagesNotTold: StoryObj<typeof ReadingNotices> = { play: expectLastFailure };

/** A system that never tells of changes. That is no fault, so nothing shows. */
export const SystemWithoutEvents: StoryObj<typeof ReadingNotices> = { play: expectNothing };

/** Claude Code has not made its folder for transcripts yet. That is a state and no problem. */
export const MissingFolder: StoryObj<typeof ReadingNotices> = { play: expectMissingFolder };

/** The state is not known: the page is cut off, or the server gives no answer or fails. */
export const NotKnown: StoryObj<typeof ReadingNotices> = { play: expectNoOldState };

interface Reading {
  api: ApiInMemory;
  server: ServerAnswers;
  live: LiveUpdatesInMemory;
  answerWith: (state: ReadingState) => Promise<void>;
}

export default { component: ReadingNotices } satisfies Meta<typeof ReadingNotices>;

async function expectEveryActivity({ canvas, canvasElement, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { answerWith }: Reading = await showReading(mount);
  const state: HTMLElement = canvas.getByRole("status");
  await expect(state).toBeEmptyDOMElement();
  await expectNoPanel(canvas, canvasElement);

  await answerWith(aReading({ activity: "stopped" }));
  await waitFor((): Promise<void> => expect(state).toHaveTextContent("are not being read at the moment"));
  await expect(canvas.getByRole("region", { name: PANEL })).toContainElement(state);
  await answerWith(aReading({ activity: "reading" }));
  await waitFor((): Promise<void> =>
    expect(state).toHaveTextContent("are still being read, so sessions can be missing"),
  );
  await answerWith(aReading({ activity: "paused", pausedBy: aFailure({ message: "The disk is full." }) }));
  await waitFor((): Promise<void> =>
    expect(state).toHaveTextContent(/^Reading is paused, .* The reason: MadeUpError MADE_UP: The disk is full\.$/),
  );
  await answerWith(aReading());

  await waitFor((): Promise<void> => expect(state).toBeEmptyDOMElement());
  await expectNoPanel(canvas, canvasElement);
}

async function expectEveryProblem({ canvas, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { answerWith }: Reading = await showReading(mount);

  await answerWith(
    aReading({
      filesSetAside: anExcerpt([
        { sessionId: "a-session", agentId: null, failure: aFailure({ code: null }) },
        { sessionId: LONG_NAME, agentId: LONG_NAME, failure: aFailure({ message: LONG_NAME }) },
      ]),
      problems: anExcerpt([
        aProblem({ kind: "agentFileTooLong" }),
        aProblem({ kind: "notAFile" }),
        aProblem({ kind: "notWatched", code: "EMFILE" }),
        aProblem({ kind: "symbolicLink" }),
        aProblem({ kind: "unknownFile" }),
        aProblem({ kind: "unreadableFile", code: "EACCES", sessionId: "a-session" }),
        aProblem({ kind: "unreadableFolder" }),
      ]),
      agentFileProblems: anExcerpt([
        { kind: "unknownPart", name: LONG_NAME, files: 1234 },
        { kind: "unknownPart", name: null, files: 1 },
        { kind: "unreadableFile", name: "color", files: 1 },
        { kind: "unreadableFile", name: null, files: 1 },
        { kind: "unsavedFile", name: "MadeUpError", files: 1 },
        { kind: "unsavedFile", name: null, files: 1 },
      ]),
    }),
  );
  await userEvent.click(
    await canvas.findByText("2 transcripts could not be saved in full, so their sessions are incomplete."),
  );
  await userEvent.click(canvas.getByText("7 problems with following the transcripts."));
  await userEvent.click(canvas.getByText("6 problems with the small files about agents."));

  await waitFor((): Promise<void> => expect(canvas.getAllByRole("listitem")).toHaveLength(15));
  await expect(canvas.getAllByRole("listitem").map(({ textContent }: HTMLElement): string => textContent)).toEqual([
    "Session a-session: MadeUpError, Dec 24, 2026, 10:05 AM",
    `Session ${LONG_NAME}, agent ${LONG_NAME}: MadeUpError MADE_UP: ${LONG_NAME}, Dec 24, 2026, 10:05 AM`,
    "The small file about an agent is too long to be read. Dec 24, 2026, 10:05 AM",
    "Something that is no file stands in the place of one, and is not read. Dec 24, 2026, 10:05 AM",
    "The system does not tell of changes, so they are found a little later. EMFILE, Dec 24, 2026, 10:05 AM",
    "A link stands where a transcript or a folder can be, and is not followed. Dec 24, 2026, 10:05 AM",
    "A file stands where no transcript is expected, and is not read. Dec 24, 2026, 10:05 AM",
    "A file cannot be opened. Session a-session, EACCES, Dec 24, 2026, 10:05 AM",
    "A folder cannot be listed, so nothing in it is read. Dec 24, 2026, 10:05 AM",
    `The part "${LONG_NAME}" is unknown or missing, in 1,234 files`,
    "A part is unknown or missing, in 1 file",
    'The file cannot be read because of the part "color", in 1 file',
    "The file is no JSON object, in 1 file",
    "The file could not be saved because of MadeUpError, in 1 file",
    "The file could not be saved, in 1 file",
  ]);
  await expect(canvas.queryByText(/^Only the first/)).toBeNull();
}

async function expectCutList({ canvas, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { answerWith }: Reading = await showReading(mount);

  await answerWith(
    aReading({
      filesSetAside: anExcerpt([{ sessionId: "a-session", agentId: null, failure: aFailure() }]),
      problems: anExcerpt(
        [aProblem({ kind: "unreadableFile" }), aProblem({ kind: "unknownFile" }), aProblem({ kind: "notWatched" })],
        1235,
      ),
      agentFileProblems: anExcerpt([{ kind: "unknownPart", name: "color", files: 2 }]),
    }),
  );
  const problems: HTMLElement = await canvas.findByText("1,234 problems with following the transcripts.");
  await expect(canvas.getByRole("region", { name: PANEL })).toContainElement(problems);
  await userEvent.click(problems);

  await expect(await canvas.findByText("Only the first 2 are shown.")).toBeVisible();
  await expect(
    canvas.getByText("1 transcript could not be saved in full, so its session is incomplete."),
  ).toBeVisible();
  await expect(canvas.getByText("1 problem with the small files about agents.")).toBeVisible();
}

async function expectLastFailure({ canvas, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { answerWith }: Reading = await showReading(mount);

  await answerWith(aReading({ noticeFailure: { failure: aFailure({ code: null }), count: 1 } }));
  const problem: HTMLElement = await canvas.findByText(
    "1 problem with telling the pages of a change, so a page can be out of date until it is loaded anew.",
  );
  await expect(problem).toBeVisible();
  await expect(canvas.getByRole("region", { name: PANEL })).toContainElement(problem);
  await answerWith(aReading({ noticeFailure: { failure: aFailure({ errorClass: LONG_NAME }), count: 1234 } }));
  await userEvent.click(await canvas.findByText(/^1,234 problems with telling the pages of a change/));

  await waitFor((): Promise<void> =>
    expect(canvas.getByRole("listitem")).toHaveTextContent(
      new RegExp(`^The last one: ${LONG_NAME} MADE_UP, Dec 24, 2026, 10:05 AM$`),
    ),
  );
  await expect(canvas.getByText("Counted since claude-lens was started.")).toBeVisible();
  await answerWith(aReading());
  await waitFor((): Promise<void> => expect(canvas.queryByRole("group")).toBeNull());
}

async function expectNothing({ canvas, canvasElement, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { answerWith, server }: Reading = await showReading(mount);

  await answerWith(aReading({ problems: anExcerpt([aProblem({ kind: "notWatched" })]) }));
  await waitFor((): Promise<void> => expect(server.client.getQueryData(READING_STATE_KEY)).toBeDefined());

  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  await expectNoPanel(canvas, canvasElement);
}

async function expectMissingFolder({ canvas, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { answerWith }: Reading = await showReading(mount);
  const state: HTMLElement = canvas.getByRole("status");
  const sentence = "There is no folder .claude/projects in your home folder yet. claude-lens goes on looking for it.";

  await answerWith(aReading({ activity: "stopped", transcriptsFolder: "missing" }));
  await waitFor((): Promise<void> => expect(state).toHaveTextContent(/^The transcripts are not being read[^.]*\.$/));
  await answerWith(aReading({ activity: "reading", transcriptsFolder: "missing" }));
  await waitFor((): Promise<void> => expect(state.textContent).toBe(sentence));
  await answerWith(aReading({ activity: "paused", pausedBy: aFailure({ code: null }), transcriptsFolder: "missing" }));
  await waitFor((): Promise<void> => expect(state).toHaveTextContent(/^Reading is paused, .* MadeUpError$/));
  await answerWith(aReading({ transcriptsFolder: "missing", problems: anExcerpt([aProblem({ kind: "notWatched" })]) }));
  await waitFor((): Promise<void> => expect(state.textContent).toBe(sentence));
  await expect(canvas.queryByRole("group")).toBeNull();
  await expect(canvas.queryByText(/problems? with/)).toBeNull();

  await answerWith(aReading());
  await waitFor((): Promise<void> => expect(state).toBeEmptyDOMElement());
}

async function expectNoOldState({ canvas, mount }: StoryContext<ReadingNoticesProps>): Promise<void> {
  const { api, server, live, answerWith }: Reading = await showReading(mount);
  const state: HTMLElement = canvas.getByRole("status");
  const reading: ReadingState = aReading({
    activity: "reading",
    agentFileProblems: anExcerpt([{ kind: "unknownPart", name: "color", files: 2 }]),
  });
  await answerWith(reading);
  await waitFor((): Promise<void> => expect(state).toHaveTextContent("still being read"));

  live.become("lost");
  await waitFor((): Promise<void> => expect(state).toBeEmptyDOMElement());
  await expect(canvas.getByText("1 problem with the small files about agents.")).toBeVisible();
  live.become("open");
  await waitFor((): Promise<void> => expect(state).toHaveTextContent("still being read"));
  server.gate.askAgain(READING_STATE_KEY);
  api.readings.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await waitFor((): Promise<void> => expect(state).toBeEmptyDOMElement());
  server.gate.askAgain(READING_STATE_KEY);
  api.readings.fail(new ServerFailureError());

  await waitFor((): Promise<void> => expect(state).toHaveTextContent("is not known"));
  await expect(canvas.getByText("1 problem with the small files about agents.")).toBeVisible();
}

async function expectNoPanel(
  canvas: StoryContext<ReadingNoticesProps>["canvas"],
  canvasElement: HTMLElement,
): Promise<void> {
  await expect(canvas.queryByRole("region")).toBeNull();
  await expect(canvas.queryByRole("heading")).toBeNull();
  await expect(canvas.queryByRole("group")).toBeNull();
  await expect(canvasElement.scrollHeight).toBe(0);
}

async function showReading(mount: StoryContext<ReadingNoticesProps>["mount"]): Promise<Reading> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  const live = new LiveUpdatesInMemory();
  await mount(<ReadingNotices server={server} live={live} formats={new Formats("en-US", "UTC")} withFiles />);

  async function answerWith(state: ReadingState): Promise<void> {
    if (api.readings.inFlight === 0) {
      server.gate.askAgain(READING_STATE_KEY);
      await waitFor((): Promise<void> => expect(api.readings.inFlight).toBe(1));
    }
    api.readings.answer(state);
    await waitFor((): Promise<void> => expect(server.client.isFetching()).toBe(0));
  }

  return { api, server, live, answerWith };
}

function aProblem(differences: Partial<FollowingProblem>): FollowingProblem {
  return { kind: "unreadableFile", code: null, sessionId: null, since: SINCE, ...differences };
}
