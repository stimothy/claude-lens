import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter, RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, userEvent, waitFor, within } from "storybook/test";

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
import { aDetailedSession, anOriginal } from "../../api/session-details.test-helper";
import { anotherUsage } from "../../api/session-list.test-helper";
import { anEmptySeries, aSeries, MadeUpBucket } from "../../api/session-series.test-helper";
import { Corner, cornersOf, DASHED_LINE, LINE } from "../../charts/drawing.test-helper";
import { Formats } from "../../figures";
import { framedRoutes } from "../../frame";
import { LiveUpdatesInMemory } from "../../live/live-updates-in-memory.test-helper";
import { enlargeText } from "../../theme/large-text.test-helper";
import { ThemeChoicesInMemory } from "../../theme/theme-choices.test-helper";
import { SessionPage, SessionPageProps } from "./session-page";
import { SeriesBucket, SeriesFigure, SessionDetails, SessionModel, SessionSeries } from "@claude-lens/contract";

const ID: string = aDetailedSession().id;
// The browser places a line of text at a fraction of a pixel.
const UNSEEN_PIXELS = 1;
const NOT_CHECKED = "Dashed: at least this much, because the newest calls are not yet checked for web searches.";
const LONG_WORD: string = "a".repeat(200);
const ANOTHER_MODEL: SessionModel = { id: "claude-haiku-5-5", name: "Haiku 5.5" };
// The longest ID that the server reads from a row about origins.
const LONG_ID: string = "b".repeat(64);
const YEAR_IN_MILLISECONDS: number = 365 * 24 * 3_600_000;
const SHARE_OF_A_CHEAPER_MODEL = 0.2;
// The least room in which the facts stand at the side.
const LEAST_ROOM_FOR_THE_SIDE = "54rem";
// The least room in which the cost and the BITE are larger than the other facts.
const LEAST_ROOM_FOR_LARGE_FIGURES = "14rem";
// Two facts of 18rem and the space between them.
const LEAST_ROOM_FOR_TWO_COLUMNS = "37rem";
const HEIGHT_OF_CHART_AT_USUAL_TEXT = 152;

/** A session about which nothing is in doubt. While its first answer is awaited, the page says so. */
export const EveryFact: StoryObj<typeof SessionPage> = { play: expectEveryFact };

/**
 * A session with one model, whose BITE and cost follow each other, and then with a cheaper one beside it, after which they
 * no longer do. The page has two charts for both, over the same time.
 */
export const OneModelAndSeveral: StoryObj<typeof SessionPage> = { play: expectTwoChartsAlways };

/**
 * The place of the facts goes by the room that the page has, and not by the window. They stand at the side, then above the rest
 * in two columns, and then in one. In each form, a fact stands right below its name when it does not fit beside it, and ends
 * where all others do.
 */
export const EveryForm: StoryObj<typeof SessionPage> = { play: expectFormToFollowRoom };

/** Every reason to doubt the figures, first of several things each and then of one each. */
export const EveryDoubt: StoryObj<typeof SessionPage> = { play: expectEveryDoubt };

/** A session without a price for any call. Its figures are unknown, and the reason stands below them. */
export const NoPrice: StoryObj<typeof SessionPage> = { play: expectNoFigures };

/** A session of which the server knows next to nothing, such as one that has only just begun. */
export const NothingKnown: StoryObj<typeof SessionPage> = { play: expectUnknownFacts };

/**
 * A session that was branched from another one. It names that one as the list does and leads to it, and says that only its
 * own calls count. One that the history does not have is named by its ID and has no page to lead to.
 */
export const Branch: StoryObj<typeof SessionPage> = { play: expectOriginalToBeNamed };

/** The longest texts and figures. Whether they fit is left to the check that follows every story. */
export const LongTextsAndFigures: StoryObj<typeof SessionPage> = { play: showLongTexts };

/** The same for a user with a large text, with which the charts are higher and the facts stand above the rest in any window. */
export const LongTextsInLargeText: StoryObj<typeof SessionPage> = {
  beforeEach: enlargeText("24px"),
  play: expectLongTextsToGrow,
};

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
  // The mark stands beside the title, and is no part of its text.
  const title: HTMLElement = canvas.getByRole("heading", { level: 1, name: "Fix the flaky login test" });
  await expect(title.parentElement).toContainElement(canvas.getByText("Running"));
  const [cost, bite, context]: HTMLElement[] = canvas.getAllByRole("definition");
  await expect(fontSizeOf(cost)).toBeGreaterThan(fontSizeOf(context));
  await expect(fontSizeOf(bite)).toBe(fontSizeOf(cost));
  await expect(factsOf(canvas)).toEqual([
    "Cost: $12.48",
    "BITE: 2,500,000",
    "Context at the last call: 112,485 tokens",
    "API calls: 1,160",
    "Agents: 3",
    "Started: Dec 24, 2026, 10:05 AM",
    "Last active: Dec 24, 2026, 12:58 PM",
    "From start to last activity: 2 hr 53 min",
    "Models: Opus 5.6, claude-made-up",
    "Project: /home/ada/work/shop",
    `Session ID: ${ID}`,
  ]);
  const facts: HTMLElement = canvas.getByRole("region", { name: "Facts" });
  await expect(within(facts).getByRole("link", { name: "What BITE and Cost mean" })).toHaveAttribute(
    "href",
    "/figures",
  );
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
  // The name of the tool in the header leads to the list, and nothing on the page does.
  await expect(within(canvas.getByRole("main")).getAllByRole("link")).toHaveLength(1);
  await expect(canvas.queryByText(/calls? ha(s|ve)|missing/)).toBeNull();
}

async function expectFormToFollowRoom({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const { api }: ShownPage = await showPage(mount);
  // Both are longer than their column. The names of the models take more lines than the path beside them.
  const models: SessionModel[] = Array.from({ length: 12 }, (_: unknown, index: number): SessionModel => ({
    id: `claude-made-up-${index}`,
    name: null,
  }));
  api.details.answer(aDetailedSession({ models, project: `/home/ada/work/${"shop/".repeat(12)}` }));
  const facts: HTMLElement = await canvas.findByRole("region", { name: "Facts" });
  const growth: HTMLElement = canvas.getByRole("region", { name: "Over time" });
  const place: HTMLElement = facts.parentElement?.parentElement ?? document.body;
  const [cost, bite, context]: HTMLElement[] = canvas.getAllByRole("definition");
  const list: HTMLElement = cost?.closest("dl") ?? document.body;

  place.style.width = LEAST_ROOM_FOR_THE_SIDE;
  await expect(topOf(facts)).toBe(topOf(growth));
  await expect(rightOf(facts)).toBeLessThan(leftOf(growth));
  await expect(topOf(bite)).toBeGreaterThan(topOf(cost));
  await expectFactsByTheirNames(list);

  place.style.width = `calc(${LEAST_ROOM_FOR_THE_SIDE} - 1px)`;
  await expect(facts.getBoundingClientRect().bottom).toBeLessThan(topOf(growth));
  await expect(leftOf(facts)).toBe(leftOf(growth));
  await expect(topOf(bite)).toBe(topOf(cost));
  await expect(topOf(context)).toBeGreaterThan(topOf(cost));
  await expectFactsByTheirNames(list);

  const besideFacts: number = place.offsetWidth - list.offsetWidth;
  place.style.width = `calc(${LEAST_ROOM_FOR_TWO_COLUMNS} + ${besideFacts}px)`;
  await expect(topOf(bite)).toBe(topOf(cost));
  place.style.width = `calc(${LEAST_ROOM_FOR_TWO_COLUMNS} + ${besideFacts - 1}px)`;
  await expect(topOf(bite)).toBeGreaterThan(topOf(cost));
  await expectFactsByTheirNames(list);

  place.style.width = LEAST_ROOM_FOR_LARGE_FIGURES;
  await expect(fontSizeOf(cost)).toBeGreaterThan(fontSizeOf(context));
  place.style.width = `calc(${LEAST_ROOM_FOR_LARGE_FIGURES} - 1px)`;
  await expect(fontSizeOf(cost)).toBe(fontSizeOf(context));

  // The check of the width that follows is about the window.
  place.style.width = "";
}

/** Each fact ends at the end of its line. It begins on the line of its name or right below it. */
async function expectFactsByTheirNames(list: HTMLElement): Promise<void> {
  for (const fact of list.children) {
    const [name, text]: DOMRect[] = Array.from(fact.children, (part: Element): DOMRect => part.getBoundingClientRect());

    await expect(text?.right, fact.textContent).toBeCloseTo(rightOf(fact));
    await expect(text?.top, fact.textContent).toBeLessThanOrEqual((name?.bottom ?? Number.NaN) + UNSEEN_PIXELS);
  }
}

async function expectTwoChartsAlways({ canvas, canvasElement, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);
  const linesOf = (): Corner[][] => Array.from(canvasElement.querySelectorAll(LINE), cornersOf);
  page.api.details.answer(aDetailedSession({ calls: 3 }));
  await waitFor((): Promise<void> => expect(page.api.seriesRequests.inFlight).toBe(1));
  page.api.seriesRequests.answer(seriesOf(3));
  await canvas.findByText("Cost so far: $0.30");
  await waitFor((): Promise<void> => expect(linesOf()).toHaveLength(2));
  await expect(canvas.getAllByRole("img")).toHaveLength(2);
  const [bite = [], cost = []]: Corner[][] = linesOf();
  await expect(sharesOfTheEnd(cost)).toEqual(sharesOfTheEnd(bite).map(nearly));

  askForAllAgain(page);
  page.api.details.answer(aDetailedSession({ calls: 3, models: [...aDetailedSession().models, ANOTHER_MODEL] }));
  page.api.seriesRequests.answer(withLastCallOfACheaperModel(seriesOf(3)));

  await canvas.findByText("Cost so far: $0.22");
  await expect(canvas.getAllByRole("img")).toHaveLength(2);
  const [biteOfBoth = [], costOfBoth = []]: Corner[][] = linesOf();
  await expect(sharesOfTheEnd(costOfBoth)).not.toEqual(sharesOfTheEnd(biteOfBoth).map(nearly));
  // Both rise at the same moments.
  await expect(costOfBoth.map(({ x }: Corner): number => x)).toEqual(biteOfBoth.map(({ x }: Corner): number => x));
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
  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Cost: ≥ $9.67"));
  await expect(factsOf(canvas)).toContain("BITE: ≥ 2,178,000");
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
  await expect(factsOf(canvas)).toContain("BITE: 2,500,000");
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
    "Cost: $0.00",
    "BITE: 0",
    "Context at the last call: None yet",
    "API calls: 0",
    "Agents: 0",
    "Started: Unknown",
    "Last active: Unknown",
    "From start to last activity: Unknown",
    "Models: None yet",
    "Project: Unknown project",
    `Session ID: ${ID}`,
  ]);
  await expect(rowsOf(canvas)[0]).toEqual(["Kind", "All calls"]);
  await expect(rowsOf(canvas)[1]).toEqual(["Uncached input", "1,000"]);
  await expect(canvas.queryByText(/^The last call is that of the main conversation/)).toBeNull();
  page.api.seriesRequests.answer(anEmptySeries());
  await expect(await canvas.findByText("No call yet, so there is nothing to draw.")).toBeVisible();
  await expect(canvas.queryByRole("img")).toBeNull();

  // The start can be missing although the last activity is known.
  await answerWith(page, aDetailedSession({ project: " ", startedAt: null, context: contextOfOneToken() }));

  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Last active: Dec 24, 2026, 12:05 PM"));
  await expect(factsOf(canvas)).toContain("Project: Unknown project");
  await expect(factsOf(canvas)).toContain("From start to last activity: Unknown");
  await expect(factsOf(canvas)).toContain("Context at the last call: 1 token");
}

async function expectOriginalToBeNamed({ canvas, mount }: StoryContext<SessionPageProps>): Promise<void> {
  const page: ShownPage = await showPage(mount);
  const links = (): [string, string | null][] =>
    within(canvas.getByRole("region", { name: "Facts" }))
      .getAllByRole("link")
      .map((link: HTMLElement): [string, string | null] => [link.textContent, link.getAttribute("href")]);

  page.api.details.answer(aDetailedSession({ branchedFrom: anOriginal() }));
  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Branched from: Find the flaky login test"));
  await expect(canvas.getByText(/^Only the calls that were made in this session count here\./)).toBeVisible();
  await expect(links()).toEqual([
    ["What BITE and Cost mean", "/figures"],
    ["Find the flaky login test", `/sessions/${anOriginal().id}`],
    ["Which calls count", "/figures"],
  ]);
  await expect(document.title).toBe("3f9c2a71 - claude-lens");

  await answerWith(page, aDetailedSession({ branchedFrom: anOriginal({ title: " " }) }));
  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Branched from: Untitled session 7b1d4e90"));
  await expect(links()).toContainEqual(["Untitled session 7b1d4e90", `/sessions/${anOriginal().id}`]);

  // The history has this one, but no address leads to its page.
  await answerWith(page, aDetailedSession({ branchedFrom: anOriginal({ id: "..", title: "Two dots" }) }));
  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain("Branched from: Two dots"));
  await expect(links()).toEqual([
    ["What BITE and Cost mean", "/figures"],
    ["Which calls count", "/figures"],
  ]);

  await answerWith(page, aDetailedSession());
  await waitFor((): Promise<void> => expect(factsOf(canvas).join()).not.toContain("Branched from"));
  await expect(canvas.queryByText(/^Only the calls/)).toBeNull();

  // The check that follows sees whether an ID without a link breaks in a narrow window.
  await answerWith(
    page,
    aDetailedSession({ branchedFrom: anOriginal({ id: LONG_ID, title: null, isInHistory: false }) }),
  );

  await waitFor((): Promise<void> => expect(factsOf(canvas)).toContain(`Branched from: ${LONG_ID}`));
  await expect(canvas.getByText(/^Only the calls that were made in this session count here\./)).toBeVisible();
  await expect(links()).toEqual([
    ["What BITE and Cost mean", "/figures"],
    ["Which calls count", "/figures"],
  ]);
}

async function showLongTexts({
  canvas,
  canvasElement,
  mount,
}: Pick<StoryContext<SessionPageProps>, "canvas" | "canvasElement" | "mount">): Promise<void> {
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
      branchedFrom: anOriginal({ id: LONG_ID, title: LONG_WORD }),
    }),
  );

  await expect(await canvas.findByRole("heading", { level: 1, name: LONG_WORD })).toBeVisible();
  await waitFor((): Promise<void> => expect(api.seriesRequests.inFlight).toBe(1));
  api.seriesRequests.answer(aSeries([{ bite: 617_283_945_061 }, { bite: 617_283_945_062 }], YEAR_IN_MILLISECONDS));
  await waitFor((): Promise<void> => expect(canvasElement.querySelectorAll(LINE)).toHaveLength(2));
  await unfoldTable(canvas);
  const facts: HTMLElement = canvas.getByRole("region", { name: "Facts" });
  // A number that lacks the room has to fail the check that follows instead of being cut in two.
  for (const figure of ["$1,234,567.89", "1,234,567,890,123", "12,345,678 tokens", "1,096 days 12 hr"]) {
    await expect(getComputedStyle(within(facts).getByText(figure)).overflowWrap).not.toBe("anywhere");
  }
  for (const cell of canvas.getAllByRole("cell")) {
    await expect(getComputedStyle(cell).overflowWrap).not.toBe("anywhere");
  }
}

async function expectLongTextsToGrow({ canvas, canvasElement, mount }: StoryContext<SessionPageProps>): Promise<void> {
  await showLongTexts({ canvas, canvasElement, mount });

  for (const chart of canvas.getAllByRole("img", { name: /so far/ })) {
    await expect(chart.offsetHeight).toBeGreaterThan(HEIGHT_OF_CHART_AT_USUAL_TEXT);
  }
  const facts: HTMLElement = canvas.getByRole("region", { name: "Facts" });
  await expect(facts.getBoundingClientRect().bottom).toBeLessThan(
    topOf(canvas.getByRole("region", { name: "Over time" })),
  );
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
  await unfoldTable(canvas);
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
  await unfoldTable(canvas);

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
  await expect(unfolding).toHaveLength(1);
  await expect(unfolding[0]).toHaveTextContent(/^1 problem with telling the pages of a change/);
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
    .map((term: HTMLElement): string =>
      `${term.textContent}: ${term.nextElementSibling?.textContent}`.replace(/\s/g, " "),
    );
}

function rowsOf(canvas: StoryContext["canvas"]): string[][] {
  return canvas
    .getAllByRole("row")
    .map((row: HTMLElement): string[] => [...row.children].map(({ textContent }: Element): string => textContent));
}

// The paragraphs below the facts.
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

/** How high each corner of a line is, as a share of its end. The axes of two totals have different steps. */
function sharesOfTheEnd(corners: Corner[]): number[] {
  const end: number = corners.at(-1)?.y ?? Number.NaN;

  return corners.map(({ y }: Corner): number => y / end);
}

function nearly(share: number): unknown {
  return expect.closeTo(share);
}

function withLastCallOfACheaperModel(series: SessionSeries): SessionSeries {
  return {
    ...series,
    buckets: series.buckets.map((bucket: SeriesBucket, index: number): SeriesBucket => {
      const { sum, runningTotal }: SeriesFigure = bucket.costInDollars;
      const cheaper: number = sum * SHARE_OF_A_CHEAPER_MODEL;

      return index < series.buckets.length - 1
        ? bucket
        : { ...bucket, costInDollars: { sum: cheaper, highest: cheaper, runningTotal: runningTotal - sum + cheaper } };
    }),
  };
}

/** Unfolds the table beside the charts, whose rows are in the page only then. */
async function unfoldTable(canvas: StoryContext["canvas"]): Promise<void> {
  await userEvent.click(canvas.getByText(/^The same as a table, /));
  await expect(await canvas.findByRole("table", { name: "Over time" })).toBeVisible();
}

function topOf(element: Element | undefined): number {
  return element?.getBoundingClientRect().top ?? Number.NaN;
}

function leftOf(element: Element | undefined): number {
  return element?.getBoundingClientRect().left ?? Number.NaN;
}

function rightOf(element: Element | undefined): number {
  return element?.getBoundingClientRect().right ?? Number.NaN;
}

function fontSizeOf(element: Element | undefined): number {
  return element ? Number.parseFloat(getComputedStyle(element).fontSize) : Number.NaN;
}

function costsInTable(canvasElement: HTMLElement): string[] {
  return Array.from(
    canvasElement.querySelectorAll("details td:last-child"),
    ({ textContent }: Element): string => textContent,
  );
}
