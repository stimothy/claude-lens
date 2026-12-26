import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter, RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, userEvent, waitFor } from "storybook/test";

import {
  detailsOfSession,
  HistoryUnavailableError,
  NoAnswerError,
  seriesOfSession,
  ServerAnswers,
  ServerFailureError,
  UnexpectedAnswerError,
} from "../../api";
import { ApiInMemory } from "../../api/api-in-memory.test-helper";
import { aFailure, anExcerpt, aReading } from "../../api/reading-state.test-helper";
import { heldAnswers } from "../../api/server-answers.test-helper";
import { aDetailedSession } from "../../api/session-details.test-helper";
import { anotherUsage } from "../../api/session-list.test-helper";
import { aSeries, MadeUpBucket } from "../../api/session-series.test-helper";
import { DASHED_LINE } from "../../charts/drawing.test-helper";
import { Formats } from "../../figures";
import { framedRoutes } from "../../frame";
import { LiveUpdatesInMemory } from "../../live/live-updates-in-memory.test-helper";
import { ThemeChoicesInMemory } from "../../theme/theme-choices.test-helper";
import { SessionPage, SessionPageProps } from "./session-page";
import { SessionDetails, SessionSeries } from "@claude-lens/contract";

const ID: string = aDetailedSession().id;
const NOT_CHECKED = "Dashed: at least this much, because the newest calls are not yet checked for web searches.";
const LONG_WORD: string = "a".repeat(200);

/** A session about which nothing is in doubt. While its first answer is awaited, the page says so. */
export const EveryFact: StoryObj<typeof SessionPage> = { play: expectEveryFact };

/** Every reason to doubt the figures, first of several things each and then of one each. */
export const EveryDoubt: StoryObj<typeof SessionPage> = { play: expectEveryDoubt };

/** A session without a price for any call. Its figures are unknown, and the reason stands below them. */
export const NoPrice: StoryObj<typeof SessionPage> = { play: expectNoFigures };

/** A session of which the server knows next to nothing, such as one that has only just begun. */
export const NothingKnown: StoryObj<typeof SessionPage> = { play: expectUnknownFacts };

/** The longest texts and figures. Whether they fit is left to the check that follows every story. */
export const LongTextsAndFigures: StoryObj<typeof SessionPage> = { play: showLongTexts };

/**
 * A session that the server does not know any more. What the page showed goes, and only a new answer brings it back. After
 * a failure, the page no longer says that the server does not know the session.
 */
export const UnknownSession: StoryObj<typeof SessionPage> = { play: expectSessionToReturn };

/**
 * A server that cannot answer. The last answer stays, except whether the session runs, and each notice says what the page
 * or the user can do.
 */
export const Failures: StoryObj<typeof SessionPage> = { play: expectLastAnswerToStay };

/**
 * Calls that the charts know before the session does, in a session that is watched while it runs. The charts wait for the
 * session, so nothing comes and goes between the two answers. Only the first answer for the calls is shown at once.
 */
export const NewerCallsBeforeTheSession: StoryObj<typeof SessionPage> = { play: expectChartsToWait };

/**
 * The same calls after the session could not be loaded, or when its answer still does not count them. Whether they made web
 * searches is not known then, so their cost is not sure until the session has counted them.
 */
export const NewerCallsWithoutTheSession: StoryObj<typeof SessionPage> = { play: expectNewerCostToBeUnsure };

/** A server that is gone, and then a page that no change reaches. Whether the session runs is not known any more. */
export const NoAnswer: StoryObj<typeof SessionPage> = { play: expectDoubtWhetherItRuns };

/** What the page says of the reading: what it does, and that a change was not told. Files are left to the list. */
export const StateOfTheReading: StoryObj<typeof SessionPage> = { play: expectReadingWithoutFiles };

interface ShownPage {
  api: ApiInMemory;
  server: ServerAnswers;
  live: LiveUpdatesInMemory;
}

export default { component: SessionPage } satisfies Meta<typeof SessionPage>;

async function expectEveryFact({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const { api }: ShownPage = await showPage(mount);
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Session");
  await expect(document.title).toBe("3f9c2a71 - claude-lens");
  await expect(stateOfPage(canvas)).toHaveTextContent("Loading the session...");
  await expect(api.details.asked).toEqual([ID]);

  api.details.answer(
    aDetailedSession({
      running: "running",
      models: [
        { id: "claude-opus-5-6", name: "Opus 5.6" },
        { id: "claude-made-up", name: null },
      ],
      lastActiveAt: "2026-12-24T12:58:59.000Z",
      calls: 1160,
    }),
  );

  await expect(await canvas.findByRole("heading", { level: 1, name: "Fix the flaky login test" })).toBeVisible();
  await expect(document.title).toBe("3f9c2a71 - claude-lens");
  await expect(stateOfPage(canvas)).toBeEmptyDOMElement();
  await expect(canvas.getByText("Running")).toBeVisible();
  await expect(factsOf(canvas)).toEqual([
    "Project: /home/ada/work/shop",
    `Session ID: ${ID}`,
    "Cost: $12.48",
    "BITE: 2.5M",
    "Context at the last call: 112,485 tokens",
    "Started: Dec 24, 2026, 10:05 AM",
    "Last active: Dec 24, 2026, 12:58 PM",
    "From start to last activity: 2 hr 53 min",
    "Models: Opus 5.6, claude-made-up",
    "API calls: 1,160",
    "Agents: 3",
  ]);
  const meaning: HTMLElement = canvas.getByText("What BITE and Cost mean");
  await expect(meaning).toBeVisible();
  // Stands below the last fact, so that unfolding it moves none of them.
  await expect(meaning.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    canvas.getByText("Agents").getBoundingClientRect().bottom,
  );
  for (const text of ["/home/ada/work/shop", ID]) {
    const fact: HTMLElement | null = canvas.getByText(text).closest("div");
    await expect(fact?.offsetWidth).toBe(fact?.parentElement?.offsetWidth);
  }
  await expect(rowsOf(canvas)).toEqual([
    ["Kind", "All calls", "Last call"],
    ["Uncached input", "1,000", "12"],
    ["Written to the cache for 5 minutes", "3,000", "0"],
    ["Written to the cache for 1 hour", "0", "2,301"],
    ["Read from the cache", "40,000", "110,172"],
    ["Output", "2,000", "1,204"],
  ]);
  await expect(canvas.getByRole("table", { name: "Tokens" })).toBeVisible();
  await expect(canvas.getByText(/^The last call is that of the main conversation/)).toBeVisible();
  await expect(canvas.getByRole("link", { name: "All sessions" })).toHaveAttribute("href", "/");
  await expect(canvas.queryByText(/calls? ha(s|ve)|missing/)).toBeNull();
}

async function expectEveryDoubt({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);

  page.api.details.answer(
    aDetailedSession({
      isIncomplete: true,
      calls: 160,
      usage: anotherUsage({ costInDollars: 9.678, bite: 2_178_000, callsWithoutPrice: 14, callsInDoubt: 2 }),
      missingPrices: [
        { unknown: "model", calls: 5 },
        { unknown: "speed", calls: 4 },
        { unknown: "processingPlace", calls: 3 },
        { unknown: "serviceTier", calls: 2 },
      ],
      rowsNotUnderstood: 1234,
    }),
  );
  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Cost: at least $9.67"));
  await expect(factsOf(canvas)).toContain("BITE: at least 2.17M");
  await expect(doubtsOf(canvas)).toEqual([
    "Incomplete: a part of this session could not be read or saved, so its figures can be too low.",
    "14 calls have no known price, so the cost and the BITE are higher than shown. The price list does not know the model of 5 calls, the speed of 4 calls, the place of processing of 3 calls, and the service tier of 2 calls.",
    "The usage of 2 calls is not fully understood.",
    "1,234 rows of the transcripts were not understood. What they say is missing here, so a figure can be too low if a call is among them.",
  ]);

  await answerWith(
    page,
    aDetailedSession({
      calls: 2,
      usage: anotherUsage({ costInDollars: 9.678, callsWithoutPrice: 1, webSearches: 1 }),
      missingPrices: [{ unknown: "model", calls: 1 }],
      rowsNotUnderstood: 1,
    }),
  );

  await waitFor((): Promise<void> =>
    expect(doubtsOf(canvas)).toEqual([
      "1 call has no known price, so the cost and the BITE are higher than shown. The price list does not know the model of 1 call.",
      "The charge for 1 web search is not in the cost.",
      "1 row of the transcripts was not understood. What it says is missing here, so a figure can be too low if it is a call.",
    ]),
  );
}

async function expectNoFigures({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);

  page.api.details.answer(
    aDetailedSession({
      calls: 2,
      usage: anotherUsage({ costInDollars: 0, bite: 0, callsWithoutPrice: 2 }),
      missingPrices: [{ unknown: "model", calls: 2 }],
    }),
  );
  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Cost: Unknown"));
  await expect(factsOf(canvas)).toContain("BITE: Unknown");
  await expect(doubtsOf(canvas)).toEqual([
    "2 calls have no known price. The price list does not know the model of 2 calls.",
  ]);

  // Rows that were not understood say nothing certain of the figures, which the list shows without a doubt too.
  await answerWith(page, aDetailedSession({ rowsNotUnderstood: 3 }));

  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Cost: $12.48"));
  await expect(factsOf(canvas)).toContain("BITE: 2.5M");
}

async function expectUnknownFacts({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);

  page.api.details.answer(
    aDetailedSession({
      title: " ",
      project: null,
      startedAt: null,
      lastActiveAt: null,
      running: "unknown",
      models: [],
      calls: 0,
      agents: 0,
      context: null,
      usage: anotherUsage({ costInDollars: 0, bite: 0 }),
    }),
  );
  await expect(await canvas.findByRole("heading", { level: 1, name: "Untitled session 3f9c2a71" })).toBeVisible();
  await expect(canvas.getByText("Not known whether it runs")).toBeVisible();
  await expect(factsOf(canvas)).toEqual([
    "Project: Unknown project",
    `Session ID: ${ID}`,
    "Cost: $0.00",
    "BITE: 0",
    "Context at the last call: None yet",
    "Started: Unknown",
    "Last active: Unknown",
    "From start to last activity: Unknown",
    "Models: None yet",
    "API calls: 0",
    "Agents: 0",
  ]);
  await expect(rowsOf(canvas)[0]).toEqual(["Kind", "All calls"]);
  await expect(rowsOf(canvas)[1]).toEqual(["Uncached input", "1,000"]);
  await expect(canvas.queryByText(/^The last call is that of the main conversation/)).toBeNull();

  // The start can be missing although the last activity is known.
  await answerWith(page, aDetailedSession({ project: " ", startedAt: null, context: contextOfOneToken() }));

  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Last active: Dec 24, 2026, 12:05 PM"));
  await expect(factsOf(canvas)).toContain("Project: Unknown project");
  await expect(factsOf(canvas)).toContain("From start to last activity: Unknown");
  await expect(factsOf(canvas)).toContain("Context at the last call: 1 token");
}

async function showLongTexts({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const { api }: ShownPage = await showPage(mount);

  api.details.answer(
    aDetailedSession({
      id: LONG_WORD,
      title: LONG_WORD,
      project: `/home/ada/${LONG_WORD}`,
      running: "unknown",
      models: [{ id: LONG_WORD, name: null }],
      startedAt: "2023-12-24T10:38:00.000Z",
      lastActiveAt: "2026-12-24T22:38:00.000Z",
      calls: 1_234_567,
      agents: 1_234_567,
      usage: anotherUsage({
        costInDollars: 1_234_567.891,
        bite: 1_234_567_890_123,
        webSearches: 1_234_565,
        callsWithoutPrice: 1_234_566,
        callsInDoubt: 1_234_564,
        tokens: {
          uncachedInput: 12_345_678_901,
          output: 12_345_678_901,
          fiveMinuteCacheWrite: 12_345_678_901,
          oneHourCacheWrite: 12_345_678_901,
          cacheRead: 12_345_678_901,
        },
      }),
      context: {
        answeredAt: "2026-12-24T12:04:00.000Z",
        model: { id: LONG_WORD, name: null },
        promptTokens: 12_345_678,
        tokens: {
          uncachedInput: 12_345_678_901,
          output: 12_345_678_901,
          fiveMinuteCacheWrite: 12_345_678_901,
          oneHourCacheWrite: 12_345_678_901,
          cacheRead: 12_345_678_901,
        },
      },
      missingPrices: [{ unknown: "processingPlace", calls: 1_234_566 }],
      rowsNotUnderstood: 1_234_567_890,
    }),
  );

  await expect(await canvas.findByRole("heading", { level: 1, name: LONG_WORD })).toBeVisible();
  // A number that lacks the room has to fail the check that follows instead of being cut in two.
  for (const figure of ["at least $1,234,567.89", "at least 1.23T", "12,345,678 tokens", "1,096 days 12 hr"]) {
    await expect(getComputedStyle(canvas.getByText(figure)).overflowWrap).not.toBe("anywhere");
  }
  for (const cell of canvas.getAllByRole("cell")) {
    await expect(getComputedStyle(cell).overflowWrap).not.toBe("anywhere");
  }
}

async function expectSessionToReturn({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);
  page.api.details.answer(aDetailedSession());
  await canvas.findByRole("heading", { level: 1, name: "Fix the flaky login test" });

  await answerWith(page, null);
  await waitFor((): Promise<void> => expect(stateOfPage(canvas)).toHaveTextContent("does not know this session"));
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Session");
  await expect(document.title).toBe("3f9c2a71 - claude-lens");
  await expect(canvas.queryByRole("table")).toBeNull();
  await expect(canvas.queryByRole("alert")).toBeNull();
  await expect(canvas.getByRole("link", { name: "All sessions" })).toBeVisible();

  page.server.gate.askAgain(detailsOfSession(ID));
  page.api.details.fail(new ServerFailureError());
  await expect(await canvas.findByRole("alert")).toHaveTextContent("The session could not be loaded.");
  await expect(stateOfPage(canvas)).toBeEmptyDOMElement();

  page.server.gate.askAgain(detailsOfSession(ID));
  page.api.details.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await waitFor((): Promise<void> => expect(stateOfPage(canvas)).toHaveTextContent("gives no answer at the moment"));
  await expect(canvas.queryByRole("table")).toBeNull();
  await answerWith(page, aDetailedSession({ title: "Back again" }));

  await expect(await canvas.findByRole("heading", { level: 1, name: "Back again" })).toBeVisible();
  await expect(stateOfPage(canvas)).toBeEmptyDOMElement();
}

async function expectLastAnswerToStay({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const { api, server }: ShownPage = await showPage(mount);
  api.details.fail(new HistoryUnavailableError());
  await expect(await canvas.findByRole("alert")).toHaveTextContent("The history of the sessions cannot be read");
  await expect(stateOfPage(canvas)).toBeEmptyDOMElement();
  server.gate.askAgain(detailsOfSession(ID));
  api.details.answer(aDetailedSession({ running: "running" }));
  await canvas.findByRole("table");
  await expect(canvas.queryByRole("alert")).toBeNull();

  api.seriesRequests.fail(new ServerFailureError());
  await canvas.findByText(/^The chart could not be loaded/);
  server.gate.askAgain(detailsOfSession(ID));
  api.details.fail(new ServerFailureError());
  await canvas.findByText(/^The session could not be loaded/);
  await expect(canvas.getAllByRole("alert")).toHaveLength(1);
  await expect(canvas.getByRole("table")).toBeVisible();
  await expect(canvas.getByText("Not known whether it runs")).toBeVisible();

  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  await expect(api.details.asked).toEqual([ID, ID, ID, ID]);
  // The charts leave it to this notice to speak for them, so its button asks for them too.
  await waitFor((): Promise<void> => expect(api.seriesRequests.asked).toHaveLength(2));
  api.details.fail(new UnexpectedAnswerError(200));

  await expect(await canvas.findByRole("link", { name: "Load this page anew" })).toHaveAttribute(
    "href",
    `/sessions/${ID}`,
  );
  await expect(canvas.getByRole("table")).toBeVisible();
  await expect(canvas.getByText("Not known whether it runs")).toBeVisible();

  api.seriesRequests.answer(aSeries([{ bite: 1000 }, { bite: 1000 }]));
  await expect(await canvas.findByText("BITE until 10:07 AM: 2K")).toBeVisible();
  await expect(canvas.getAllByRole("alert")).toHaveLength(1);
  server.gate.askAgain(detailsOfSession(ID));
  api.details.answer(aDetailedSession({ running: "running" }));
  await expect(await canvas.findByText("BITE so far: 2K")).toBeVisible();
  await expect(canvas.queryByRole("alert")).toBeNull();
}

async function expectChartsToWait({ canvas, canvasElement, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);
  const { api, server }: ShownPage = page;
  api.details.answer(aDetailedSession({ calls: 1 }));
  await waitFor((): Promise<void> => expect(api.seriesRequests.inFlight).toBe(1));
  server.gate.askAgain(detailsOfSession(ID));
  api.seriesRequests.answer(seriesOf(2));
  await canvas.findByText("Cost so far: at least $0.20");
  api.details.answer(aDetailedSession({ calls: 2 }));
  await canvas.findByText("Cost so far: $0.20");
  const seen = new Set<string>();
  const observer = new MutationObserver((): unknown => seen.add(aboutCost(canvasElement)));
  observer.observe(canvasElement, { childList: true, characterData: true, subtree: true });

  askForAllAgain(page);
  // As many stretches as the session counts calls, but one call more.
  api.seriesRequests.answer(aSeries([{ bite: 20_000 }, { calls: 2, bite: 40_000 }]));
  await waitFor((): Promise<void> => expect(server.client.isFetching({ queryKey: seriesOfSession(ID) })).toBe(0));
  await expect(aboutCost(canvasElement)).toBe("Cost so far: $0.20");
  await expect(costsInTable(canvasElement)).toEqual(["$0.10", "$0.20"]);
  api.details.answer(aDetailedSession({ calls: 3 }));

  await canvas.findByText("Cost so far: $0.30");
  observer.disconnect();
  await expect([...seen].filter((text: string): boolean => text !== "Cost so far: $0.20")).toEqual([
    "Cost so far: $0.30",
  ]);
  await expect(costsInTable(canvasElement)).toEqual(["$0.10", "$0.30"]);

  // Calls that the session counts already have nothing to wait for.
  await answerWith(page, aDetailedSession({ calls: 4 }));
  await waitFor((): Promise<void> => expect(server.client.isFetching({ queryKey: detailsOfSession(ID) })).toBe(0));
  askForAllAgain(page);
  api.seriesRequests.answer(seriesOf(4));
  await canvas.findByText("Cost so far: $0.40");
  await expect(api.details.inFlight).toBe(1);

  // After a failure, a newer attempt is waited for as well.
  api.details.fail(new ServerFailureError());
  await canvas.findByText("Cost until 10:09 AM: $0.40");
  askForAllAgain(page);
  api.seriesRequests.answer(seriesOf(5));
  await waitFor((): Promise<void> => expect(server.client.isFetching({ queryKey: seriesOfSession(ID) })).toBe(0));
  await expect(aboutCost(canvasElement)).toBe("Cost until 10:09 AM: $0.40");
  api.details.answer(aDetailedSession({ calls: 5 }));
  await canvas.findByText("Cost so far: $0.50");
}

async function expectNewerCostToBeUnsure({
  canvas,
  canvasElement,
  mount,
}: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);
  const { api, server }: ShownPage = page;
  const dashedLines = (): number[] =>
    canvas.getAllByRole("img").map((chart: HTMLElement): number => chart.querySelectorAll(DASHED_LINE).length);
  api.details.answer(aDetailedSession({ calls: 2 }));
  await waitFor((): Promise<void> => expect(api.seriesRequests.inFlight).toBe(1));
  api.seriesRequests.answer(seriesOf(2));
  await canvas.findByText("Cost so far: $0.20");
  await expect(dashedLines()).toEqual([0, 0]);

  // The state of the reading and a session that the user has left are on their way all the time. Nothing waits for them.
  await expect(api.readings.inFlight).toBe(1);
  void server.client.query({
    queryKey: detailsOfSession("another-session"),
    queryFn: (): Promise<null> => Promise.withResolvers<null>().promise,
  });
  askForAllAgain(page);
  api.seriesRequests.answer(seriesOf(4));
  api.details.fail(new ServerFailureError());
  await canvas.findByText("Cost until 10:09 AM: at least $0.40");
  await expect(canvas.getByText("BITE until 10:09 AM: 80K")).toBeVisible();
  await expect(aboutCost(canvasElement)).toBe(`Cost until 10:09 AM: at least $0.40 ${NOT_CHECKED}`);
  await expect(dashedLines()).toEqual([0, 1]);
  await expect(costsInTable(canvasElement)).toEqual(["$0.10", "$0.20", "at least $0.30", "at least $0.40"]);

  // Its answer comes and still does not count all of them. The next request does not take the newer charts away again.
  server.gate.askAgain(detailsOfSession(ID));
  await expect(aboutCost(canvasElement)).toBe(`Cost until 10:09 AM: at least $0.40 ${NOT_CHECKED}`);
  api.details.answer(aDetailedSession({ calls: 3 }));
  await canvas.findByText("Cost so far: at least $0.40");
  server.gate.askAgain(detailsOfSession(ID));
  await waitFor((): Promise<void> => expect(api.details.inFlight).toBe(1));
  await expect(aboutCost(canvasElement)).toBe(`Cost so far: at least $0.40 ${NOT_CHECKED}`);
  await expect(costsInTable(canvasElement)).toEqual(["$0.10", "$0.20", "$0.30", "at least $0.40"]);

  api.details.answer(aDetailedSession({ calls: 4 }));
  await canvas.findByText("Cost so far: $0.40");
  await expect(dashedLines()).toEqual([0, 0]);
  await expect(canvas.queryByText(NOT_CHECKED)).toBeNull();
}

async function expectDoubtWhetherItRuns({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);
  page.api.details.answer(aDetailedSession({ running: "running" }));
  await canvas.findByText("Running");

  page.server.gate.askAgain(detailsOfSession(ID));
  page.api.details.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await expect(await canvas.findByText("Not known whether it runs")).toBeVisible();
  await expect(stateOfPage(canvas)).toHaveTextContent("gives no answer at the moment");
  await expect(canvas.getByRole("table")).toBeVisible();
  await answerWith(page, aDetailedSession({ running: "running" }));
  await canvas.findByText("Running");

  page.live.become("lost");

  await expect(await canvas.findByText("Not known whether it runs")).toBeVisible();
  await expect(stateOfPage(canvas)).toBeEmptyDOMElement();
  await expect(canvas.getByRole("table")).toBeVisible();
}

async function expectReadingWithoutFiles({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const { api }: ShownPage = await showPage(mount);
  api.details.answer(aDetailedSession());
  await canvas.findByRole("table");

  api.readings.answer(
    aReading({
      activity: "reading",
      filesSetAside: anExcerpt([{ sessionId: "another", agentId: null, failure: aFailure() }]),
      problems: anExcerpt([{ kind: "unreadableFile", code: null, sessionId: null, since: aFailure().time }]),
      agentFileProblems: anExcerpt([{ kind: "unknownPart", name: "color", files: 2 }]),
      noticeFailure: { failure: aFailure(), count: 1 },
    }),
  );

  await expect(await canvas.findByText(/^The transcripts are still being read/)).toBeVisible();
  await userEvent.click(canvas.getByText(/^1 problem with telling the pages of a change/));
  await expect(canvas.getByText(/^The last one: MadeUpError MADE_UP/)).toBeVisible();
  const unfolding: HTMLElement[] = canvas.getAllByRole("group");
  await expect(unfolding).toHaveLength(2);
  await expect(unfolding[0]).toHaveTextContent(/^1 problem with telling the pages of a change/);
  await expect(unfolding[1]).toHaveTextContent(/^What BITE and Cost mean/);
}

async function showPage(mount: StoryContext<SessionPageProps>["mount"]): Promise<ShownPage> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  const live = new LiveUpdatesInMemory();
  const element: React.ReactElement = <SessionPage server={server} live={live} formats={new Formats("en-US", "UTC")} />;
  // The frame is what breaks a long title.
  const routes: RouteObject[] = framedRoutes([{ path: "sessions/:id", element }], {
    themeChoices: new ThemeChoicesInMemory(),
  });
  const router: DataRouter = createMemoryRouter(routes, { initialEntries: [`/sessions/${ID}`] });
  await mount(<RouterProvider router={router} />);

  return { api, server, live };
}

async function answerWith({ api, server }: ShownPage, answer: SessionDetails | null): Promise<void> {
  server.gate.askAgain(detailsOfSession(ID));
  await waitFor((): Promise<void> => expect(api.details.inFlight).toBe(1));
  api.details.answer(answer);
}

function contextOfOneToken(): SessionDetails["context"] {
  const { context }: SessionDetails = aDetailedSession();

  return context === null ? null : { ...context, promptTokens: 1 };
}

// The state of the reading stands above that of the page, and that of the charts below it.
function stateOfPage(canvas: StoryContext["canvas"]): HTMLElement {
  return canvas.getAllByRole("status")[1] ?? document.body;
}

function factsOf(canvas: StoryContext["canvas"]): string[] {
  return canvas
    .queryAllByRole("term")
    .map((term: HTMLElement): string => `${term.textContent}: ${term.nextElementSibling?.textContent}`);
}

function rowsOf(canvas: StoryContext["canvas"]): string[][] {
  return canvas
    .getAllByRole("row")
    .map((row: HTMLElement): string[] => [...row.children].map(({ textContent }: Element): string => textContent));
}

// The paragraphs between the facts and the table.
function doubtsOf(canvas: StoryContext["canvas"]): string[] {
  const doubts: string[] = [];
  let next: Element | null | undefined = canvas.getAllByRole("term")[0]?.closest("dl")?.nextElementSibling;
  while (next?.tagName === "P") {
    doubts.push(next.textContent);
    next = next.nextElementSibling;
  }

  return doubts;
}

function askForAllAgain({ server }: ShownPage): void {
  server.gate.askAgain(detailsOfSession(ID));
  server.gate.askAgain(seriesOfSession(ID));
}

/** A series of calls that cost ten cents each, one in a minute. */
function seriesOf(calls: number): SessionSeries {
  return aSeries(Array.from({ length: calls }, (): MadeUpBucket => ({ bite: 20_000 })));
}

/** What stands above and below the chart of the cost. */
function aboutCost(canvasElement: HTMLElement): string {
  return Array.from(
    canvasElement.querySelectorAll("figure:last-of-type :is(figcaption, figcaption ~ p)"),
    ({ textContent }: Element): string => textContent,
  ).join(" ");
}

function costsInTable(canvasElement: HTMLElement): string[] {
  return Array.from(
    canvasElement.querySelectorAll("details td:last-child"),
    ({ textContent }: Element): string => textContent,
  );
}
