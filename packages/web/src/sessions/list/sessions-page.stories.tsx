import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, userEvent, waitFor } from "storybook/test";

import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  SESSION_LISTS,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "../../api";
import { ApiInMemory } from "../../api/api-in-memory.test-helper";
import { heldAnswers } from "../../api/server-answers.test-helper";
import { aList, aSession, anotherUsage } from "../../api/session-list.test-helper";
import { Formats } from "../../figures";
import { LiveUpdatesInMemory } from "../../live/live-updates-in-memory.test-helper";
import { enlargeText } from "../../theme/large-text.test-helper";
import { SessionsPage, SessionsPageProps } from "./sessions-page";
import { SessionList, SessionSummary } from "@claude-lens/contract";

const LONG_WORD: string = "a".repeat(200);

/** The list with every mark that an entry can have. While the first answer is awaited, the page says so. */
export const EveryMark: StoryObj<typeof SessionsPage> = { play: expectEveryMark };

/** The longest texts and figures. Whether they fit is left to the check that follows every story. */
export const LongTextsAndFigures: StoryObj<typeof SessionsPage> = { play: showLongTexts };

/** The same for a user with a large text. */
export const LongTextsInLargeText: StoryObj<typeof SessionsPage> = {
  beforeEach: enlargeText("24px"),
  play: showLongTexts,
};

/**
 * A session of which rows are missing. A word beside its title says so, and the keyboard or a press opens the explanation,
 * which closes when the focus moves on. It ends open, so that the checks that follow see it.
 */
export const MissingRows: StoryObj<typeof SessionsPage> = { play: explainMissingRows };

/** A history without sessions, which is no longer said to be empty after a failure, and a place behind the last one. */
export const NoSessions: StoryObj<typeof SessionsPage> = { play: expectNoSessions };

/** The order changes while a link in the list has the focus, which stays on its session. */
export const OrderChanges: StoryObj<typeof SessionsPage> = { play: expectFocusToStay };

/**
 * A history that cannot be read. The notice stays while the page asks again, and goes with the answer, which stays when
 * the history cannot be read once more.
 */
export const HistoryUnavailable: StoryObj<typeof SessionsPage> = { play: expectNoticeUntilAnswer };

/**
 * A server that fails. The page keeps its last answer, but no longer says that a session runs, and asks again only when
 * the user wants it.
 */
export const ServerFailure: StoryObj<typeof SessionsPage> = { play: tryAgainAfterFailure };

/**
 * A server that is gone, first before any answer and then after one. The page keeps its last answer, but no longer says of
 * any session whether it runs.
 */
export const NoAnswer: StoryObj<typeof SessionsPage> = { play: expectDoubtUntilAnswer };

/**
 * A page that no change reaches. No session is said to run any more, and the list leaves it to the notice in the header
 * to say why, also when a request fails meanwhile.
 */
export const CutOff: StoryObj<typeof SessionsPage> = { play: expectDoubtUntilStreamOpens };

/** An address with a place that the server does not know. A link leads to the newest sessions. */
export const UnknownPlace: StoryObj<typeof SessionsPage> = { play: leaveUnknownPlace };

/** An answer that this page does not know. A link loads the page anew instead of leading there inside the app. */
export const UnexpectedAnswer: StoryObj<typeof SessionsPage> = { play: expectLinkThatLoads };

export default { component: SessionsPage } satisfies Meta<typeof SessionsPage>;

async function expectEveryMark({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerAt("/", api)} />);
  await expect(stateOfList(canvas)).toHaveTextContent("Loading the sessions...");
  await expect(canvas.queryByRole("table")).toBeNull();

  api.answer(
    aList([
      aSession({
        id: "a",
        running: "running",
        models: [
          { id: "claude-opus-5-6", name: "Opus 5.6" },
          { id: "claude-made-up", name: null },
        ],
      }),
      aSession({ id: "b", usage: anotherUsage({ costInDollars: 4.219, bite: 1_239_000, callsWithoutPrice: 3 }) }),
      aSession({ id: "c", calls: 1, usage: anotherUsage({ costInDollars: 0, bite: 0, callsWithoutPrice: 1 }) }),
      aSession({ id: "d", usage: anotherUsage({ costInDollars: 0.0049, callsWithoutPrice: 1, callsInDoubt: 2 }) }),
      aSession({ id: "e", usage: anotherUsage({ costInDollars: 0.001, callsInDoubt: 1 }) }),
      aSession({ id: "f/0123456789", title: null, project: null, startedAt: null, running: "unknown" }),
      aSession({ id: "g", title: " ", project: "", calls: 0, startedAt: null, lastActiveAt: null, models: [] }),
      aSession({ id: "h", calls: 0, usage: anotherUsage({ costInDollars: 0, bite: 0 }) }),
      aSession({ id: "i", usage: anotherUsage({ costInDollars: 0.001 }) }),
      aSession({ id: "j", usage: anotherUsage({ costInDollars: 0.409, webSearches: 200 }) }),
      aSession({ id: "k", usage: anotherUsage({ webSearches: 1 }) }),
      aSession({ id: "l", calls: 1, usage: anotherUsage({ webSearches: 5, callsWithoutPrice: 1, callsInDoubt: 1 }) }),
      aSession({
        id: "m",
        models: [
          { id: "claude-haiku-4-5-20251001", name: "Haiku 4.5" },
          { id: "claude-opus-5-6", name: "Opus 5.6" },
          { id: "claude-haiku-4-5", name: "Haiku 4.5" },
        ],
      }),
      aSession({ id: "n", isIncomplete: true, usage: anotherUsage({ costInDollars: 4.219, bite: 1_239_000 }) }),
    ]),
  );

  await waitFor((): Promise<void> => expect(stateOfList(canvas)).toBeEmptyDOMElement());
  await expect(canvas.getByRole("link", { name: "What BITE and Cost mean" })).toHaveAttribute("href", "/figures");
  await expect(canvas.getByRole("table", { name: "Sessions" })).toBeVisible();
  await expect(rowsOf(canvas).map(textOf)).toEqual([
    "Fix the flaky login test Running /home/ada/work/shop Opus 5.6, claude-made-up $12.48 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 ≥ $4.21 ≥ 1,239,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 Unknown Unknown Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 ≥ $0.004 ≥ 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 ≥ $0.001 ≥ 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Untitled session f/012345 Not known whether it runs Unknown project Opus 5.6 $12.48 2,500,000 Unknown Dec 24, 2026, 12:05 PM",
    "Untitled session g Unknown project None yet $12.48 2,500,000 Unknown Unknown",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 $0.00 0 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 < $0.01 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 ≥ $0.40 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 ≥ $12.48 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Opus 5.6 Unknown Unknown Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test /home/ada/work/shop Haiku 4.5, Opus 5.6 $12.48 2,500,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
    "Fix the flaky login test Incomplete /home/ada/work/shop Opus 5.6 ≥ $4.21 ≥ 1,239,000 Dec 24, 2026, 10:05 AM Dec 24, 2026, 12:05 PM",
  ]);
  await expect(canvas.getByRole("link", { name: "Untitled session f/012345" })).toHaveAttribute(
    "href",
    "/sessions/f%2F0123456789",
  );
  await expect(canvas.getAllByRole("img", { name: "at least" })[0]).toHaveTextContent("≥");
  await expect(canvas.getAllByText("Dec 24, 2026, 10:05 AM")[0]).toHaveAttribute(
    "datetime",
    "2026-12-24T10:05:00.000Z",
  );
  await expect(canvas.queryByRole("link", { name: "Older sessions" })).toBeNull();
  await expect(canvas.queryByRole("link", { name: "Newest sessions" })).toBeNull();
}

async function showLongTexts({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerAt("/", api)} />);

  api.answer(
    aList([
      aSession({
        title: LONG_WORD,
        project: `/home/ada/${LONG_WORD}`,
        running: "unknown",
        isIncomplete: true,
        models: [{ id: LONG_WORD, name: null }],
        startedAt: "2026-12-24T22:38:00.000Z",
        calls: 1_234_567,
        usage: anotherUsage({
          costInDollars: 1_234_567.891,
          bite: 1_234_567_890_123,
          webSearches: 1_234_565,
          callsWithoutPrice: 1_234_566,
          callsInDoubt: 1_234_564,
        }),
      }),
    ]),
  );

  const cost: HTMLElement = await canvas.findByText("$1,234,567.89");
  const bite: HTMLElement = canvas.getByText("1,234,567,890,123");
  await expect(canvas.getByRole("link", { name: LONG_WORD })).toBeVisible();
  // A number that lacks the room has to fail the check that follows instead of being cut in two.
  for (const figure of [cost, bite]) {
    await expect(getComputedStyle(figure).overflowWrap).not.toBe("anywhere");
    await expect(getComputedStyle(figure).whiteSpace).toBe("nowrap");
  }
}

async function explainMissingRows({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerAt("/", api)} />);
  api.answer(
    aList([aSession({ id: "a", title: "First", isIncomplete: true }), aSession({ id: "b", title: "Second" })]),
  );
  const mark: HTMLElement = await canvas.findByRole("button", { name: "Incomplete" });
  const explanation: HTMLElement = canvas.getByText(/^Incomplete: a part of this session could not be read or saved/);
  await expect(canvas.getByRole("rowheader", { name: /^First/ })).toContainElement(mark);
  await expect(explanation).not.toBeVisible();

  canvas.getByRole("link", { name: "First" }).focus();
  await userEvent.tab();
  await expect(mark).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect(explanation).toBeVisible();
  await userEvent.tab();
  await expect(canvas.getByRole("link", { name: "Second" })).toHaveFocus();
  await expect(explanation).not.toBeVisible();

  await userEvent.click(mark);
  await expect(explanation).toBeVisible();
  // A press on the text, such as to copy it, is not one elsewhere.
  await userEvent.click(explanation);
  await expect(explanation).toBeVisible();
}

async function expectNoSessions({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: SessionsPageProps["server"] = heldAnswers(api);
  const router: DataRouter = routerAt("/", api, server);
  await mount(<RouterProvider router={router} />);
  api.answer(aList([]));
  await waitFor((): Promise<void> => expect(stateOfList(canvas)).toHaveTextContent("They appear here by themselves"));
  await expect(canvas.queryByRole("table")).toBeNull();
  await expect(canvas.queryByText("What BITE and Cost mean")).toBeNull();
  await expect(canvas.queryByRole("navigation")).toBeNull();

  server.gate.askAgain(SESSION_LISTS);
  api.fail(new ServerFailureError());
  await expect(await canvas.findByRole("alert")).toHaveTextContent("The sessions could not be loaded.");
  await expect(stateOfList(canvas)).toBeEmptyDOMElement();

  await router.navigate("/?before=a-place");
  await waitFor((): Promise<void> => expect(api.inFlight).toBe(1));
  api.answer(aList([]));

  await waitFor((): Promise<void> => expect(stateOfList(canvas)).toHaveTextContent("There are no older sessions."));
  await expect(canvas.getByRole("link", { name: "Newest sessions" })).toHaveAttribute("href", "/");
}

async function expectFocusToStay({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: SessionsPageProps["server"] = heldAnswers(api);
  const first: SessionSummary = aSession({ id: "first", title: "First" });
  const second: SessionSummary = aSession({ id: "second", title: "Second" });
  await mount(<RouterProvider router={routerAt("/", api, server)} />);
  api.answer(aList([first, second]));
  const link: HTMLElement = await canvas.findByRole("link", { name: "Second" });
  link.focus();

  server.gate.askForNews(SESSION_LISTS);
  api.answer(aList([second, first]));

  await waitFor((): Promise<void> => expect(rowsOf(canvas)[0]).toHaveTextContent("Second"));
  await expect(link).toHaveFocus();
  await expect(link).toHaveTextContent("Second");
}

async function expectNoticeUntilAnswer({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: SessionsPageProps["server"] = heldAnswers(api);
  await mount(<RouterProvider router={routerAt("/", api, server)} />);
  api.fail(new HistoryUnavailableError());
  const notice: HTMLElement = await canvas.findByRole("alert");
  await expect(notice).toHaveTextContent("cannot be read at the moment. This page tries again by itself.");
  await expect(stateOfList(canvas)).toBeEmptyDOMElement();

  server.gate.askAgain(SESSION_LISTS);
  await waitFor((): Promise<void> => expect(api.inFlight).toBe(1));
  await expect(canvas.getByRole("alert")).toBe(notice);
  await expect(stateOfList(canvas)).toBeEmptyDOMElement();
  api.answer(aList([aSession({ running: "running" })]));

  await expect(await canvas.findByRole("rowheader")).toBeVisible();
  await expect(canvas.queryByRole("alert")).toBeNull();

  server.gate.askAgain(SESSION_LISTS);
  api.fail(new HistoryUnavailableError());

  await expect(await canvas.findByRole("alert")).toBeVisible();
  await expect(canvas.getByRole("rowheader")).toHaveTextContent("Not known whether it runs");
}

async function tryAgainAfterFailure({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: SessionsPageProps["server"] = heldAnswers(api);
  await mount(<RouterProvider router={routerAt("/", api, server)} />);
  api.answer(aList([aSession({ running: "running" })]));
  await canvas.findByRole("rowheader");
  server.gate.askForNews(SESSION_LISTS);
  api.fail(new ServerFailureError());
  await expect(await canvas.findByRole("alert")).toHaveTextContent("claude-lens has written the error to its output.");
  await expect(canvas.getByRole("rowheader")).toHaveTextContent("Not known whether it runs");

  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  await expect(api.asked).toHaveLength(3);
  api.answer(aList([aSession({ title: "Second answer" })]));

  await expect(await canvas.findByRole("link", { name: "Second answer" })).toBeVisible();
  await expect(canvas.queryByRole("alert")).toBeNull();
}

async function expectDoubtUntilAnswer({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: SessionsPageProps["server"] = heldAnswers(api);
  const list: SessionList = aList([aSession({ id: "a", running: "running" }), aSession({ id: "b" })]);
  await mount(<RouterProvider router={routerAt("/", api, server)} />);
  api.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await waitFor((): Promise<void> =>
    expect(stateOfList(canvas)).toHaveTextContent("claude-lens gives no answer at the moment"),
  );
  server.gate.askAgain(SESSION_LISTS);
  api.answer(list);
  await canvas.findByText("Running");

  server.gate.askAgain(SESSION_LISTS);
  api.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await expect(await canvas.findAllByText("Not known whether it runs")).toHaveLength(2);
  await expect(canvas.queryByText("Running")).toBeNull();
  await expect(stateOfList(canvas)).toHaveTextContent("claude-lens gives no answer at the moment");
  await expect(canvas.queryByRole("alert")).toBeNull();
  server.gate.askAgain(SESSION_LISTS);
  api.answer(list);

  await expect(await canvas.findByText("Running")).toBeVisible();
  await expect(stateOfList(canvas)).toBeEmptyDOMElement();
}

async function expectDoubtUntilStreamOpens({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: SessionsPageProps["server"] = heldAnswers(api);
  const live = new LiveUpdatesInMemory();
  const list: SessionList = aList([aSession({ id: "a", running: "running" }), aSession({ id: "b" })]);
  await mount(<RouterProvider router={routerAt("/", api, server, live)} />);
  api.answer(list);
  await canvas.findByText("Running");

  live.become("lost");
  await expect(await canvas.findAllByText("Not known whether it runs")).toHaveLength(2);
  server.gate.askAgain(SESSION_LISTS);
  api.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await waitFor((): Promise<void> => expect(server.client.isFetching({ queryKey: SESSION_LISTS })).toBe(0));
  await expect(stateOfList(canvas)).toBeEmptyDOMElement();
  live.become("open");
  await waitFor((): Promise<void> => expect(stateOfList(canvas)).toHaveTextContent("gives no answer"));
  server.gate.askAgain(SESSION_LISTS);
  api.answer(list);

  await expect(await canvas.findByText("Running")).toBeVisible();
  await expect(stateOfList(canvas)).toBeEmptyDOMElement();
}

async function leaveUnknownPlace({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerAt("/?before=made-up", api)} />);
  api.fail(new UnknownPlaceError());
  await expect(await canvas.findByRole("alert")).toHaveTextContent("names a place in the list that does not exist");

  await userEvent.click(canvas.getByRole("link", { name: "Newest sessions" }));

  await waitFor((): Promise<void> => expect(api.inFlight).toBe(1));
  await expect(api.asked).toEqual([
    { before: "made-up", limit: 50 },
    { before: null, limit: 50 },
  ]);
  await expect(canvas.queryByRole("alert")).toBeNull();
}

async function expectLinkThatLoads({ canvas, mount }: StoryContext<SessionsPageProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerAt("/?before=a-place", api)} />);
  api.fail(new UnexpectedAnswerError(200));
  const link: HTMLElement = await canvas.findByRole("link", { name: "Load this page anew" });
  await expect(canvas.getByRole("alert")).toHaveTextContent("do not fit together, as after an update.");
  await expect(link).toHaveAttribute("href", "/?before=a-place");

  const isLeftToTheBrowser: boolean = await isClickLeftToTheBrowser(link);

  await expect(isLeftToTheBrowser).toBe(true);
}

// Notices whether the app has taken the click, and keeps the browser from loading the page, which would end the tests.
async function isClickLeftToTheBrowser(link: HTMLElement): Promise<boolean> {
  let isLeft = false;
  function stopAtTheEnd(event: MouseEvent): void {
    isLeft = !event.defaultPrevented;
    event.preventDefault();
  }

  window.addEventListener("click", stopAtTheEnd, { once: true });
  await userEvent.click(link);

  return isLeft;
}

// The page has another state above it, that of the reading.
function stateOfList(canvas: StoryContext["canvas"]): HTMLElement {
  return canvas.getAllByRole("status").slice(-1)[0] ?? document.body;
}

// Without the row that holds the heads of the columns, which only the wide form shows.
function rowsOf(canvas: StoryContext["canvas"]): HTMLElement[] {
  return canvas
    .getAllByRole("rowheader")
    .map((header: HTMLElement): HTMLElement => header.closest("tr") ?? document.body);
}

// Without what a popover holds, which shows only once it is opened.
function textOf(element: HTMLElement): string {
  const pieces: string[] = [];
  const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() !== null) {
    if (walker.currentNode.parentElement?.closest("[popover]") === null) {
      pieces.push(walker.currentNode.textContent ?? "");
    }
  }

  return pieces.join(" ").replace(/\s+/g, " ").trim();
}

function routerAt(
  address: string,
  api: ApiInMemory,
  server: SessionsPageProps["server"] = heldAnswers(api),
  live: LiveUpdatesInMemory = new LiveUpdatesInMemory(),
): DataRouter {
  const element: React.ReactElement = (
    <SessionsPage server={server} live={live} formats={new Formats("en-US", "UTC")} />
  );

  return createMemoryRouter([{ path: "/", element }], { initialEntries: [address] });
}
