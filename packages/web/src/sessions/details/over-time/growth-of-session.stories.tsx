import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { MemoryRouter } from "react-router";
import { expect, userEvent, waitFor } from "storybook/test";

import { detailsOfSession, NoAnswerError, seriesOfSession, ServerAnswers, ServerFailureError } from "../../../api";
import { ApiInMemory } from "../../../api/api-in-memory.test-helper";
import { heldAnswers } from "../../../api/server-answers.test-helper";
import { aDetailedSession } from "../../../api/session-details.test-helper";
import { anotherUsage } from "../../../api/session-list.test-helper";
import { aSeries } from "../../../api/session-series.test-helper";
import { Formats } from "../../../figures";
import { GrowthOfSession, GrowthOfSessionProps } from "./growth-of-session";
import { SessionDetails, SessionSeries } from "@claude-lens/contract";

const SESSION: SessionDetails = aDetailedSession({ calls: 6 });
const { id: ID }: SessionDetails = SESSION;
const EVERY_DOUBT: SessionDetails = aDetailedSession({
  isIncomplete: true,
  usage: anotherUsage({ webSearches: 2, callsWithoutPrice: 1 }),
});
const HOUR_IN_MILLISECONDS = 3_600_000;
// The library keeps an empty path for a line without a point.
const LINE = ".recharts-line-curve[d]";
const DASHED_LINE: string = `${LINE}[stroke-dasharray]`;

/**
 * Charts that arrive after the facts. What stands below them keeps its place. The Tab key passes them by and reaches the
 * table with the same figures, which begins folded.
 */
export const Growth: StoryObj<typeof GrowthOfSession> = { play: expectGrowthAndTable };

/** Every reason why a total can be higher. The notes are known before the charts, so again nothing moves. */
export const EveryDoubt: StoryObj<typeof GrowthOfSession> = { play: expectEveryReason };

/** Only a call without a sure price. The totals before it are sure. */
export const DoubtFromACallOn: StoryObj<typeof GrowthOfSession> = { play: expectSureStart };

/** The longest amounts and times, in a language that writes them longer. That they fit is checked after every story. */
export const LongFigures: StoryObj<typeof GrowthOfSession> = { play: showLongFigures };

/** A session of one call. A sentence says why there is no chart, until a failure makes that uncertain. */
export const NothingToDraw: StoryObj<typeof GrowthOfSession> = { play: expectSentence };

/** Calls that the server does not find although it knows the session. Whether it still does is asked once and not again. */
export const UnknownCalls: StoryObj<typeof GrowthOfSession> = { play: expectQuestionForSession };

/** A server that cannot answer. Older charts stay. */
export const Failures: StoryObj<typeof GrowthOfSession> = { play: expectChartsToStay };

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
  await expect(canvas.queryByRole("img")).toBeNull();
  await expect(api.seriesRequests.asked).toEqual([{ id: ID, points: 500 }]);
  const place: number = placeBelow(canvas);

  api.seriesRequests.answer(aSeries([{ calls: 2, bite: 1000 }, null, { calls: 4, bite: 500 }], HOUR_IN_MILLISECONDS));

  await waitForLines(canvasElement, 2);
  await expect(canvasElement.querySelectorAll(DASHED_LINE)).toHaveLength(0);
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
  await expect(canvas.getByText("The same as a table")).toHaveFocus();
  await expect(canvas.getByRole("table")).not.toBeVisible();
  await expect(await rowsOfTable(canvas)).toEqual([
    ["Until", "Calls", "BITE so far", "Cost so far"],
    ["11:05 AM", "2", "1K", "$0.005"],
    ["1:05 PM", "4", "1.5K", "$0.0075"],
  ]);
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
    ["11:05 AM", "1", "at least 1K", "at least $0.00504"],
    ["12:05 PM", "1", "at least 3.2K", "at least $0.016"],
  ]);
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
    ["11:05 AM", "1", "1K", "$0.005"],
    ["12:05 PM", "1", "at least 2K", "at least $0.01"],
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
  const { api }: ShownGrowth = await showGrowth(mount, {
    session: EVERY_DOUBT,
    formats: new Formats("de-DE", "UTC"),
  });

  api.seriesRequests.answer(series);

  await waitForLines(canvasElement, 2);
  await expect(await rowsOfTable(canvas)).toHaveLength(3);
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
  await expect(await canvas.findByRole("alert")).toHaveTextContent("The chart could not be loaded.");
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  await expect(canvasElement.querySelector("figure")).toBeNull();

  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  api.seriesRequests.answer(aSeries([{ bite: 1000 }, { bite: 1000 }]));
  await waitForLines(canvasElement, 2);
  await expect(canvas.queryByRole("alert")).toBeNull();

  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await waitForState(canvas, "gives no answer at the moment");
  await expect(canvas.getAllByRole("img")).toHaveLength(2);
}

async function expectNoSecondNotice({ canvas, mount }: StoryContext<GrowthOfSessionProps>): Promise<void> {
  const { api, server }: ShownGrowth = await showGrowth(mount, { failureOfSession: new ServerFailureError() });

  api.seriesRequests.answer(null);
  await waitFor((): Promise<void> => expect(canvas.getByRole("status")).toBeEmptyDOMElement());
  await waitFor((): Promise<void> => expect(api.details.inFlight).toBe(0));
  server.gate.askAgain(seriesOfSession(ID));
  api.seriesRequests.fail(new ServerFailureError());

  await waitFor((): Promise<void> => expect(server.client.isFetching()).toBe(0));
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

function namesOfCharts(canvas: StoryContext<GrowthOfSessionProps>["canvas"]): (string | null)[] {
  return canvas.getAllByRole("img").map(({ ariaLabel }: HTMLElement): string | null => ariaLabel);
}

async function rowsOfTable(canvas: StoryContext<GrowthOfSessionProps>["canvas"]): Promise<string[][]> {
  await userEvent.click(canvas.getByText("The same as a table"));
  await expect(canvas.getByRole("table")).toBeVisible();

  return canvas
    .getAllByRole("row")
    .map((row: HTMLElement): string[] => [...row.children].map(({ textContent }: Element): string => textContent));
}
