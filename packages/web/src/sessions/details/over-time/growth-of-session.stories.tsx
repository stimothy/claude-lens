import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";
import { expect, userEvent, waitFor } from "storybook/test";

import {
  detailsOfSession,
  HistoryUnavailableError,
  NoAnswerError,
  seriesOfSession,
  ServerAnswers,
  ServerFailureError,
  UnexpectedAnswerError,
} from "../../../api";
import { ApiInMemory } from "../../../api/api-in-memory.test-helper";
import { heldAnswers } from "../../../api/server-answers.test-helper";
import { aDetailedSession } from "../../../api/session-details.test-helper";
import { anotherUsage } from "../../../api/session-list.test-helper";
import { aSeries } from "../../../api/session-series.test-helper";
import { Corner, cornersOf, DASHED_LINE, LINE } from "../../../charts/drawing.test-helper";
import { Formats } from "../../../figures";
import { enlargeText } from "../../../theme/large-text.test-helper";
import { GrowthOfSession, GrowthOfSessionProps } from "./growth-of-session";
import { SessionDetails, SessionSeries } from "@claude-lens/contract";

const SESSION: SessionDetails = aDetailedSession({ calls: 6 });
const { id: ID }: SessionDetails = SESSION;
const EVERY_DOUBT: SessionDetails = aDetailedSession({
  isIncomplete: true,
  usage: anotherUsage({ webSearches: 2, callsWithoutPrice: 1 }),
});
const TWO_CALLS: SessionSeries = aSeries([{ bite: 1000 }, { bite: 1000 }]);
const CAPTIONS_OF_NOW: string[] = ["BITE so far: 2K", "Cost so far: $0.01"];
const CAPTIONS_OF_OLDER_CHARTS: string[] = ["BITE until 10:07 AM: 2K", "Cost until 10:07 AM: $0.01"];
const HOUR_IN_MILLISECONDS = 3_600_000;

/**
 * Charts that arrive after the facts. What stands below them keeps its place. Each draws its own total: level while nothing
 * happens, and rising at the end of the stretch in which calls were answered. The Tab key passes the charts by and reaches
 * the line that unfolds a table with the same figures and says how many rows it has.
 */
export const Growth: StoryObj<typeof GrowthOfSession> = { play: expectGrowthAndTable };

/** Every reason why a total can be higher. The notes are known before the charts, so again nothing moves. */
export const EveryDoubt: StoryObj<typeof GrowthOfSession> = { play: expectEveryReason };

/**
 * What stands below does not move down for a user with a large text either, with which the line below the charts takes two
 * lines in a narrow window.
 */
export const GrowthInLargeText: StoryObj<typeof GrowthOfSession> = {
  beforeEach: enlargeText("24px"),
  play: expectPlaceToBeKept,
};

/** Web searches alone. Their charge is missing in the cost, and the BITE is sure. */
export const WebSearches: StoryObj<typeof GrowthOfSession> = { play: expectDoubtInCostAlone };

/** A least cost below a cent. Its caption says how much it is, because "at least $0.00" would say nothing. */
export const LeastCostBelowACent: StoryObj<typeof GrowthOfSession> = { play: expectLeastCostToSaySomething };

/** Only a call without a sure price. The totals before it are sure. */
export const DoubtFromACallOn: StoryObj<typeof GrowthOfSession> = { play: expectSureStart };

/**
 * The longest amounts and times, in a language that writes them longer, also in the captions of older charts. That they fit
 * is checked after every story.
 */
export const LongFigures: StoryObj<typeof GrowthOfSession> = { play: showLongFigures };

/** A session of one call. A sentence says why there is no chart, until a failure makes that uncertain. */
export const NothingToDraw: StoryObj<typeof GrowthOfSession> = { play: expectSentence };

/** The same session on a page that is cut off. A second call can have been answered since, so the sentence is not said. */
export const NothingToDrawWhileCutOff: StoryObj<typeof GrowthOfSession> = { play: expectNoSentence };

/** Calls that the server does not find although it knows the session. Whether it still does is asked once and not again. */
export const UnknownCalls: StoryObj<typeof GrowthOfSession> = { play: expectQuestionForSession };

/**
 * A server that cannot answer. Older charts stay, and neither they nor the notice say anything of now, whatever the failure
 * is. The next answer brings that back.
 */
export const Failures: StoryObj<typeof GrowthOfSession> = { play: expectChartsToStay };

/**
 * A page that is cut off, which the notice in the header says. The charts speak of nothing as now, whether a request has
 * failed or not, and only what holds for them is said here.
 */
export const FailureWhileCutOff: StoryObj<typeof GrowthOfSession> = { play: expectOnlyWordOfCharts };

/** A page that has said already why it knows nothing newer. No second notice and no older sentence stands here then. */
export const FailureOfThePage: StoryObj<typeof GrowthOfSession> = { play: expectNoSecondNotice };

interface ShownGrowth {
  api: ApiInMemory;
  server: ServerAnswers;
}

export default { component: GrowthOfSession } satisfies Meta<typeof GrowthOfSession>;

async function expectGrowthAndTable({
  canvas,
  canvasElement,
  mount,
}: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api }: ShownGrowth = await showGrowth(mount);
  await expect(canvas.getByRole("status")).toHaveTextContent("Loading the chart...");
  await expect(canvas.getByText(/^BITE so far:/)).not.toBeVisible();
  // As long as the line that takes its place can be, with a row for each of the 6 calls.
  await expect(canvas.getByText("The same as a table, 6 rows")).not.toBeVisible();
  await expect(canvas.queryByRole("img")).toBeNull();
  await expect(api.seriesRequests.asked).toEqual([{ id: ID, points: 500 }]);
  const place: number = placeBelow(canvas);

  api.seriesRequests.answer(aSeries([{ calls: 2, bite: 1000 }, null, { calls: 4, bite: 500 }], HOUR_IN_MILLISECONDS));

  await waitForLines(canvasElement, 2);
  await expect(canvasElement.querySelectorAll(DASHED_LINE)).toHaveLength(0);
  const [bite, cost]: Element[] = [...canvasElement.querySelectorAll(LINE)];
  await expect(amountsOfAxes(canvas)).toEqual([
    ["1.5K", "1K", "500", "0"],
    ["$0.008", "$0.006", "$0.004", "$0.002", "$0"],
  ]);
  await expect(bite && cornersOf(bite)).toEqual(stairs(1000 / 1500, 1));
  await expect(cost && cornersOf(cost)).toEqual(stairs(0.005 / 0.008, 0.0075 / 0.008));
  await expect(bite?.getAttribute("stroke")).not.toBe(cost?.getAttribute("stroke"));
  await expect(placeBelow(canvas)).toBe(place);
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  await expect(captionsAndNotes(canvasElement)).toEqual(["BITE so far: 1.5K", "Cost so far: < $0.01"]);
  await expect(namesOfCharts(canvas)).toEqual([
    "BITE so far, from 10:05 AM to 1:05 PM. The table below holds the same figures.",
    "Cost so far, from 10:05 AM to 1:05 PM. The table below holds the same figures.",
  ]);

  // The simulated key passes by an image also when a real one would stop there, so the attribute is looked for too.
  await expect(canvasElement.querySelector('[tabindex]:not([tabindex="-1"])')).toBeNull();
  await userEvent.tab();
  await expect(canvas.getByText("The same as a table, 2 rows")).toHaveFocus();
  await expect(canvas.queryByRole("table")).toBeNull();
  await expect(await rowsOfTable(canvas)).toEqual([
    ["Until", "Calls", "BITE so far", "Cost so far"],
    ["11:05 AM", "2", "1,000", "$0.005"],
    ["1:05 PM", "4", "1,500", "$0.008"],
  ]);
}

async function expectPlaceToBeKept({
  canvas,
  canvasElement,
  mount,
}: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api }: ShownGrowth = await showGrowth(mount);
  const place: number = placeBelow(canvas);

  api.seriesRequests.answer(aSeries([{ calls: 2, bite: 1000 }, null, { calls: 4, bite: 500 }], HOUR_IN_MILLISECONDS));

  await waitForLines(canvasElement, 2);
  await expect(placeBelow(canvas)).toBe(place);
}

async function expectEveryReason({ canvas, canvasElement, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api }: ShownGrowth = await showGrowth(mount, { session: EVERY_DOUBT });
  const place: number = placeBelow(canvas);

  api.seriesRequests.answer(aSeries([{ bite: 1009 }, { bite: 2191, callsWithoutPrice: 1 }], HOUR_IN_MILLISECONDS));

  await waitForLines(canvasElement, 2);
  await expect(placeBelow(canvas)).toBe(place);
  await expect(captionsAndNotes(canvasElement)).toEqual([
    "BITE so far: at least 3.2K",
    "Dashed: at least this much, because a part of this session is missing and calls up to there have no sure price.",
    "Cost so far: at least $0.01",
    "Dashed: at least this much, because a part of this session is missing, the charge for web searches is not known, and " +
      "calls up to there have no sure price.",
  ]);
  await expect((await rowsOfTable(canvas)).slice(1)).toEqual([
    ["11:05 AM", "1", "at least 1,009", "at least $0.005"],
    ["12:05 PM", "1", "at least 3,200", "at least $0.01"],
  ]);
}

async function expectDoubtInCostAlone({
  canvas,
  canvasElement,
  mount,
}: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api }: ShownGrowth = await showGrowth(mount, {
    session: aDetailedSession({ calls: 2, usage: anotherUsage({ webSearches: 2 }) }),
  });

  api.seriesRequests.answer(aSeries([{ bite: 20_000 }, { bite: 10_000 }]));

  await waitForLines(canvasElement, 2);
  const dashedLines: number[] = canvas
    .getAllByRole("img")
    .map((chart: HTMLElement): number => chart.querySelectorAll(DASHED_LINE).length);
  await expect(dashedLines).toEqual([0, 1]);
  await expect((await rowsOfTable(canvas)).slice(1)).toEqual([
    ["10:06 AM", "1", "20,000", "at least $0.10"],
    ["10:07 AM", "1", "30,000", "at least $0.15"],
  ]);
}

async function expectLeastCostToSaySomething({
  canvasElement,
  mount,
}: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api }: ShownGrowth = await showGrowth(mount, { session: EVERY_DOUBT });

  api.seriesRequests.answer(aSeries([{ bite: 309 }, { bite: 591 }]));

  await waitForLines(canvasElement, 2);
  await expect(captionsAndNotes(canvasElement)).toContain("Cost so far: at least $0.004");
}

async function expectSureStart({ canvas, canvasElement, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api }: ShownGrowth = await showGrowth(mount, {
    session: { ...SESSION, usage: anotherUsage({ callsInDoubt: 1 }) },
  });
  const place: number = placeBelow(canvas);

  api.seriesRequests.answer(aSeries([{ bite: 1000 }, { bite: 1000, callsInDoubt: 1 }], HOUR_IN_MILLISECONDS));

  await waitForLines(canvasElement, 4);
  await expect(placeBelow(canvas)).toBe(place);
  await expect(captionsAndNotes(canvasElement)).toEqual([
    "BITE so far: at least 2K",
    "Dashed: at least this much, because calls up to there have no sure price.",
    "Cost so far: at least $0.01",
    "Dashed: at least this much, because calls up to there have no sure price.",
  ]);
  await expect((await rowsOfTable(canvas)).slice(1)).toEqual([
    ["11:05 AM", "1", "1,000", "< $0.01"],
    ["12:05 PM", "1", "at least 2,000", "at least $0.01"],
  ]);
}

async function showLongFigures({ canvas, canvasElement, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const bite = 123_456_789_012;
  const series: SessionSeries = aSeries(
    [
      { calls: 123_456, bite },
      { calls: 123_456, bite },
    ],
    9_999 * HOUR_IN_MILLISECONDS,
  );
  const { api, server }: ShownGrowth = await showGrowth(mount, {
    session: { ...EVERY_DOUBT, calls: 1160 },
    formats: new Formats("de-DE", "UTC"),
  });

  // The session has more calls than the table can have rows.
  await expect(canvas.getByText("The same as a table, 500 rows")).not.toBeVisible();

  api.seriesRequests.answer(series);

  await waitForLines(canvasElement, 2);
  await expect(await rowsOfTable(canvas)).toHaveLength(3);
  server.gate.askAgain(seriesOfSession(EVERY_DOUBT.id));
  api.seriesRequests.fail(new ServerFailureError());
  await canvas.findByRole("alert");
  await expect(canvas.getByText("BITE until 5. Apr. 2029, 16:05: at least 246 Mrd.")).toBeVisible();
  await expect(canvas.getByText("Cost until 5. Apr. 2029, 16:05: at least 1.234.567,89 $")).toBeVisible();
}

async function expectSentence({ canvas, canvasElement, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount, { session: { ...SESSION, calls: 1 } });
  // Space for charts that are not going to come would only be taken away again.
  await expect(canvasElement.querySelector("figure")).toBeNull();

  api.seriesRequests.answer({ ...aSeries([{}]), to: aSeries([]).from });

  await waitForState(canvas, "One call so far, so there is no growth to draw.");
  await expect(canvas.queryByRole("img")).toBeNull();
  await expect(canvasElement.querySelector("details")).toBeNull();
  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.fail(new ServerFailureError());

  await canvas.findByRole("alert");
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
}

async function expectNoSentence({ canvas, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount, {
    session: { ...SESSION, calls: 1 },
    connection: "lost",
  });

  api.seriesRequests.answer({ ...aSeries([{}]), to: aSeries([]).from });

  await waitFor((): Promise<void> => expect(server.client.isFetching()).toBe(0));
  await waitFor((): Promise<void> => expect(canvas.getByRole("status")).toBeEmptyDOMElement());
  await expect(canvas.queryByRole("img")).toBeNull();
}

async function expectQuestionForSession({ canvas, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount);
  const { gate }: ServerAnswers = server;
  const askedAgain: (readonly unknown[])[] = [];
  const askAgain: ServerAnswers["gate"]["askAgain"] = gate.askAgain.bind(gate);
  gate.askAgain = (questions: readonly unknown[]): void => {
    askedAgain.push(questions);
    askAgain(questions);
  };

  api.seriesRequests.answer(null);

  await waitForState(canvas, "claude-lens did not find the calls of this session.");
  await expect(canvas.queryByRole("img")).toBeNull();
  await expect(askedAgain).toEqual([detailsOfSession(ID)]);
  await expect(api.seriesRequests.asked).toHaveLength(1);

  askAgain(seriesOfSession(ID));
  api.seriesRequests.fail(new ServerFailureError());
  await canvas.findByRole("alert");
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  await expect(askedAgain).toHaveLength(1);
}

async function expectChartsToStay({ canvas, canvasElement, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount);
  api.seriesRequests.fail(new ServerFailureError());
  await expect((await canvas.findByRole("alert")).textContent).toBe(
    "The chart could not be loaded. claude-lens has written the error to its output.Try again",
  );
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  await expect(canvasElement.querySelector("figure")).toBeNull();

  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  api.seriesRequests.answer(TWO_CALLS);
  await waitForLines(canvasElement, 2);
  await expect(canvas.queryByRole("alert")).toBeNull();

  await expect(captionsAndNotes(canvasElement)).toEqual(CAPTIONS_OF_NOW);

  for (const [failure, role, text] of [
    [
      new ServerFailureError(),
      "alert",
      "Newer charts could not be loaded. claude-lens has written the error to its output. The charts below are from an earlier answer.Try again",
    ],
    [
      new NoAnswerError({ cause: new TypeError("Failed to fetch") }),
      "status",
      "claude-lens gives no answer at the moment, so what is shown can be out of date. This page tries again by itself. The charts below are from an earlier answer.",
    ],
    [
      new HistoryUnavailableError(),
      "alert",
      "The history of the sessions cannot be read at the moment. This page tries again by itself. The charts below are from an earlier answer.",
    ],
    [
      new UnexpectedAnswerError(200),
      "alert",
      "This page and claude-lens do not fit together, as after an update. The charts below are from an earlier answer.Load this page anew",
    ],
  ] as const) {
    server.gate.askAgain(seriesOfSession(ID));
    api.seriesRequests.fail(failure);

    await waitFor((): Promise<void> => expect(canvas.getByRole(role).textContent).toBe(text));
    await expect(canvas.queryAllByRole("alert")).toHaveLength(role === "alert" ? 1 : 0);
    await expect(captionsAndNotes(canvasElement)).toEqual(CAPTIONS_OF_OLDER_CHARTS);
    await expect(namesOfCharts(canvas)).toEqual([
      "BITE, from 10:05 AM to 10:07 AM. The table below holds the same figures.",
      "Cost, from 10:05 AM to 10:07 AM. The table below holds the same figures.",
    ]);
  }

  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.answer(TWO_CALLS);
  await waitFor((): Promise<void> => expect(captionsAndNotes(canvasElement)).toEqual(CAPTIONS_OF_NOW));
  await expect(canvas.queryByRole("alert")).toBeNull();
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
}

async function expectOnlyWordOfCharts({
  canvas,
  canvasElement,
  mount,
}: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount, { connection: "lost" });
  api.seriesRequests.answer(TWO_CALLS);
  await waitForLines(canvasElement, 2);
  await expect(captionsAndNotes(canvasElement)).toEqual(CAPTIONS_OF_OLDER_CHARTS);
  await expect(canvas.getByRole("status").textContent).toBe("The charts below are from an earlier answer.");

  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));

  await waitFor((): Promise<void> => expect(server.client.isFetching()).toBe(0));
  await expect(captionsAndNotes(canvasElement)).toEqual(CAPTIONS_OF_OLDER_CHARTS);
  await expect(canvas.getByRole("status").textContent).toBe("The charts below are from an earlier answer.");
}

async function expectNoSecondNotice({
  canvas,
  canvasElement,
  mount,
}: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount, { failureOfSession: new ServerFailureError() });

  api.seriesRequests.answer(null);
  await waitFor((): Promise<void> => expect(canvas.getByRole("status")).toBeEmptyDOMElement());
  await waitFor((): Promise<void> => expect(api.details.inFlight).toBe(0));
  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.fail(new ServerFailureError());

  await waitFor((): Promise<void> => expect(server.client.isFetching()).toBe(0));
  await expect(canvas.queryByRole("alert")).toBeNull();
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();

  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.answer(TWO_CALLS);
  await waitForLines(canvasElement, 2);
  await expect(captionsAndNotes(canvasElement)).toEqual(CAPTIONS_OF_OLDER_CHARTS);
  await expect(canvas.queryByRole("alert")).toBeNull();
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
}

async function showGrowth(
  mount: StoryContext<GrowthOfSessionProps>["mount"],
  differences: Partial<GrowthOfSessionProps> = {},
): Promise<ShownGrowth> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  await mount(
    <MemoryRouter>
      <GrowthOfSession
        id={ID}
        session={SESSION}
        failureOfSession={null}
        server={server}
        connection="open"
        formats={new Formats("en-US", "UTC")}
        {...differences}
      />
      <p>Below</p>
    </MemoryRouter>,
  );

  return { api, server };
}

// The library draws once it knows how wide the page is.
async function waitForLines(canvasElement: HTMLElement, lines: number): Promise<void> {
  await waitFor((): Promise<void> => expect(canvasElement.querySelectorAll(LINE)).toHaveLength(lines));
}

async function waitForState(canvas: StoryContext<GrowthOfSessionProps>["canvas"], text: string): Promise<void> {
  await waitFor((): Promise<void> => expect(canvas.getByRole("status")).toHaveTextContent(text));
}

function placeBelow(canvas: StoryContext<GrowthOfSessionProps>["canvas"]): number {
  return canvas.getByText("Below").getBoundingClientRect().top;
}

function captionsAndNotes(canvasElement: HTMLElement): string[] {
  return [...canvasElement.querySelectorAll("figcaption, figcaption ~ p")].map(
    ({ textContent }: Element): string => textContent,
  );
}

/** The amounts beside each chart, from the top. */
function amountsOfAxes(canvas: StoryContext<GrowthOfSessionProps>["canvas"]): string[][] {
  return canvas
    .getAllByRole("img")
    .map((chart: HTMLElement): string[] =>
      Array.from(chart.querySelectorAll("span"), ({ textContent }: Element): string => textContent),
    );
}

/** The corners of a line that rises to a share of its axis after a third of the time, and to another one at the end. */
function stairs(first: number, second: number): Record<keyof Corner, unknown>[] {
  return [
    [0, 0],
    [1 / 3, 0],
    [1 / 3, first],
    [1, first],
    [1, second],
  ].map(([x = 0, y = 0]: number[]): Record<keyof Corner, unknown> => ({ x: expect.closeTo(x), y: expect.closeTo(y) }));
}

function namesOfCharts(canvas: StoryContext<GrowthOfSessionProps>["canvas"]): (string | null)[] {
  return canvas.getAllByRole("img").map(({ ariaLabel }: HTMLElement): string | null => ariaLabel);
}

async function rowsOfTable(canvas: StoryContext<GrowthOfSessionProps>["canvas"]): Promise<string[][]> {
  await userEvent.click(canvas.getByText(/^The same as a table, /));
  await expect(await canvas.findByRole("table")).toBeVisible();

  return canvas
    .getAllByRole("row")
    .map((row: HTMLElement): string[] => [...row.children].map(({ textContent }: Element): string => textContent));
}
