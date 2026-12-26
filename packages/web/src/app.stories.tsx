import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter, RouteObject } from "react-router";
import { expect, userEvent, waitFor, within } from "storybook/test";

import {
  DETAILS_OF_SESSIONS,
  SeriesQuestion,
  ServerAnswers,
  ServerFailureError,
  SESSION_LISTS,
  SessionListPlace,
} from "./api";
import { ApiInMemory } from "./api/api-in-memory.test-helper";
import { aFailure, anExcerpt, aReading } from "./api/reading-state.test-helper";
import { heldAnswers } from "./api/server-answers.test-helper";
import { aDetailedSession, anOriginal } from "./api/session-details.test-helper";
import { aList, anotherUsage, aSession } from "./api/session-list.test-helper";
import { aSeries } from "./api/session-series.test-helper";
import { someSettings } from "./api/settings-overview.test-helper";
import { App, AppProps } from "./app";
import { DASHED_LINE } from "./charts/drawing.test-helper";
import { Formats } from "./figures";
import { framedRoutes, Page } from "./frame";
import { askAtNews } from "./live/ask-at-news";
import { LiveUpdatesInMemory } from "./live/live-updates-in-memory.test-helper";
import { pressOnRealKeyboard, pressWithRealMouse } from "./look/real-input.test-helper";
import { appRoutes } from "./routes";
import { ThemeChoices } from "./theme";
import { followSavedChoice } from "./theme/theme-choice";
import { ThemeChoicesInMemory } from "./theme/theme-choices.test-helper";
import { OriginalSession, SessionDetails, SessionSummary } from "@claude-lens/contract";

// In CSS pixels. The accessibility check asks for the same, but not of a field that stands inside its label.
const LEAST_SIZE_FOR_TOUCH = 24;
// 40rem at the usual size of text.
const LEAST_WIDTH_FOR_WORDS = 640;
const WIDE_WINDOW = 1200;
const WINDOW_HEIGHT = 900;
const NEWEST: SessionListPlace = { before: null, limit: 50 };

/** The first page in its frame. The Tab key reaches everything in it, and the first button leads past the header. */
export const FirstPage: StoryObj<typeof App> = { play: walkThroughByKeyboard };

/** The way from the newest sessions to older ones and back. Each part is asked for again when it is shown again. */
export const WayThroughTheList: StoryObj<typeof App> = { play: walkThroughTheList };

/** From the list to a session and back. The list is asked for again, also when the server told of a change meanwhile. */
export const WayToASession: StoryObj<typeof App> = { play: goToASessionAndBack };

/**
 * The page of a session in its whole frame, with a line for a doubt below each chart and the one of a branch. In a wide
 * window, the facts stand at the side and all of it fits into 900 pixels, both charts among it. In a narrow one the facts
 * stand above the rest.
 */
export const SessionInView: StoryObj<typeof App> = { play: expectSessionInView };

/** The way from the list to what its two main figures mean, and back. That page shows no session and asks for none. */
export const WayToTheMeaning: StoryObj<typeof App> = { play: goToTheMeaningAndBack };

/**
 * The way to the settings through the header and back. The settings are asked for whenever they begin to be shown, and no
 * event of the server has them asked for: only what has a page ask for everything does.
 */
export const WayToTheSettings: StoryObj<typeof App> = { play: goToTheSettingsAndBack };

/**
 * The page for the settings and the menu in the header show the same choice, whichever of the two it was made in, and also one
 * that another page of the browser keeps.
 */
export const LookInTwoPlaces: StoryObj<typeof App> = { play: chooseInBothPlaces };

/**
 * The explanation of a session of which something is missing, in the real frame and with the real mouse and keyboard. It
 * stays while the user is at it, and closes with Escape and as soon as the focus is elsewhere, wherever it was before.
 */
export const ExplanationInTheFrame: StoryObj<typeof App> = { play: openAndCloseTheExplanation };

/** "Back" while the first request is still in flight. The list waits for it and asks once more only after a change. */
export const BackDuringARequest: StoryObj<typeof App> = { play: comeBackDuringARequest };

/** From one session to another, also to one that was shown before. Each begins anew and is asked for. */
export const WayBetweenSessions: StoryObj<typeof App> = { play: goBetweenSessions };

/**
 * What the server says of a change reaches the page of a session, also when it is about another one, and the list is not
 * asked for meanwhile. The calls over time are asked for only when the change is about this session. A session that the server does not know yet appears by itself, and then its charts, which only news of its calls
 * asks for again.
 */
export const LiveSession: StoryObj<typeof App> = { play: followOneSession };

/**
 * A branch whose original is read later. The link to it appears by itself, also when the news comes while the page does not
 * know yet that the session is a branch, and leads to the page of the original.
 */
export const LiveBranch: StoryObj<typeof App> = { play: followToTheOriginal };

/**
 * What the server says of a change reaches the list, also when it comes during a request. When the stream is lost, a notice
 * stands in the header, and once it is open again, the page asks for everything.
 */
export const LiveList: StoryObj<typeof App> = { play: followTheServer };

/** The server is stopped from a page. Its last figures stay below the notice until a server is there again. */
export const StopTheServer: StoryObj<typeof App> = { play: stopTheServer };

/** "Back" brings the place in the list into view that the user had left. */
export const PlaceInView: StoryObj<typeof App> = { play: expectPlaceToBeKept };

/** An address without a page, inside the frame. A link leads back to the first page, and the focus follows to it. */
export const UnknownAddress: StoryObj<typeof App> = { play: returnToFirstPage };

/** A page with a word and an address that are longer than a narrow window. They break instead of widening the page. */
export const LongWords: StoryObj<typeof App> = { play: showLongWords };

/** A page that fails, inside the frame, which stays. */
export const FailingPage: StoryObj<typeof App> = { play: expectErrorInFrame };

/** A mistake in the code that asks the server. It is not taken for a failure of the server. */
export const MistakeWhileAsking: StoryObj<typeof App> = { play: expectMistakeToShow };

/** The same mistake in the request for the state of the reading, which stands on the page beside the list. */
export const MistakeWhileAskingForReading: StoryObj<typeof App> = { play: expectMistakeOfReadingToShow };

export default { component: App } satisfies Meta<typeof App>;

async function walkThroughByKeyboard({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const themeChoices = new ThemeChoicesInMemory();
  const api = new ApiInMemory();
  await mount(<App router={routerAt("/", routesTo(api, themeChoices))} />);
  api.answer(aList([aSession({ title: "First" }), aSession({ id: "second", title: "Second" })], "a-place"));
  api.readings.answer(aReading());
  await canvas.findByRole("link", { name: "Second" });
  const skip: HTMLElement = canvas.getByRole("button", { name: "Skip to the content" });
  const menu: HTMLElement = canvas.getByRole("button", { name: "Theme and colors" });
  const stop: HTMLElement = canvas.getByRole("button", { name: "Stop claude-lens" });
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Sessions");
  await expect(document.head).toContainHTML("<title>Sessions - claude-lens</title>");
  await expect(canvas.getByRole("banner")).toBeVisible();
  await waitFor((): Promise<void> =>
    expect(canvas.getByRole("contentinfo")).toHaveTextContent(/^Transcripts up to date ?Runs only on this computer$/),
  );
  await expect(getComputedStyle(skip).clipPath).not.toBe("none");

  const links: HTMLElement[] = ["claude-lens", "What BITE and Cost mean", "First", "Second", "Older sessions"].map(
    (name: string): HTMLElement => canvas.getByRole("link", { name }),
  );
  const pages: HTMLElement[] = within(canvas.getByRole("navigation", { name: "Pages" })).getAllByRole("link");
  // The name of the tool leads to the sessions too, so a narrow window leaves out the link beside it.
  await expect(pages.map(({ ariaLabel }: HTMLElement): string | null => ariaLabel)).toEqual(
    window.innerWidth >= LEAST_WIDTH_FOR_WORDS ? ["Sessions", "Settings"] : ["Settings"],
  );
  for (const next of [skip, ...links.slice(0, 1), ...pages, menu, stop, ...links.slice(1)]) {
    await userEvent.tab();
    await expect(next).toHaveFocus();
    await expect(getComputedStyle(next)).toMatchObject({ clipPath: "none", outlineStyle: "solid" });
  }
  await userEvent.tab();
  await expect(canvas.getByRole("main")).not.toHaveFocus();
  await expect(links[0]?.querySelector("svg")).toBeVisible();
  await expect(within(stop).getByText("Stop").offsetWidth > 0).toBe(window.innerWidth >= LEAST_WIDTH_FOR_WORDS);
  menu.focus();
  await userEvent.keyboard("{Enter}");
  const theme: HTMLElement = canvas.getByRole("combobox", { name: "Theme" });
  const colors: HTMLElement = canvas.getByRole("combobox", { name: "Color vision" });
  for (const next of [theme, colors]) {
    await userEvent.tab();
    await expect(next).toHaveFocus();
    await expect(shorterSideOf(next)).toBeGreaterThanOrEqual(LEAST_SIZE_FOR_TOUCH);
  }
  // The accessibility check asks the same of the links in the page, which may instead have enough room around them.
  for (const pressed of [skip, ...links.slice(0, 1), ...pages, menu, stop]) {
    await expect(shorterSideOf(pressed)).toBeGreaterThanOrEqual(LEAST_SIZE_FOR_TOUCH);
  }
  // What can show its icon alone tells its name below the mouse too.
  const namesBelowTheMouse: string[] = [...canvas.getByRole("banner").querySelectorAll<HTMLElement>("a, button")]
    .filter((pressed: HTMLElement): boolean => pressed.ariaLabel !== null && pressed.querySelector("svg") !== null)
    .map((pressed: HTMLElement): string => pressed.title);
  await expect(namesBelowTheMouse).toEqual(["Settings", "Theme and colors", "Stop claude-lens"]);

  // How a native field answers the arrow keys is the browser's, and a simulated key does not reach it.
  await userEvent.selectOptions(theme, "Dark");
  await userEvent.selectOptions(colors, "Deutan (weak green)");
  await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await expect(document.documentElement).toHaveAttribute("data-color-vision", "deutan");
  await expect(themeChoices.load()).toEqual({ theme: "dark", colorVision: "deutan" });

  skip.focus();
  await userEvent.keyboard("{Enter}");
  await expect(canvas.getByRole("main")).toHaveFocus();
}

async function returnToFirstPage({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  await mount(<App router={routerAt("/no/such/page", routesTo(new ApiInMemory()))} />);
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Page not found");
  await expect(canvas.getByRole("link", { name: "claude-lens" })).toBeVisible();
  await expect(document.body).toHaveFocus();

  await userEvent.click(canvas.getByRole("link", { name: "Go to the first page" }));

  await expect(await canvas.findByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
  await expect(canvas.getByRole("main")).toHaveFocus();
}

async function walkThroughTheList({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<App router={routerAt("/", routesTo(api))} />);
  // React shows the page twice while it is developed, and the library still sends one request.
  await expect(api.asked).toEqual([NEWEST]);
  api.answer(aList([aSession({ title: "Newest" })], "a+place&more"));

  await userEvent.click(await canvas.findByRole("link", { name: "Older sessions" }));
  await waitFor((): Promise<void> => expect(api.asked).toEqual([NEWEST, { before: "a+place&more", limit: 50 }]));
  await expect(canvas.queryByRole("link", { name: "Newest" })).toBeNull();
  await expect(canvas.getByRole("main")).toHaveFocus();
  api.answer(aList([aSession({ title: "Older" })]));
  await canvas.findByRole("link", { name: "Older" });

  await userEvent.click(canvas.getByRole("link", { name: "Newest sessions" }));
  await expect(await canvas.findByRole("link", { name: "Newest" })).toBeVisible();
  await waitFor((): Promise<void> => expect(api.asked).toHaveLength(3));
  await expect(api.asked[2]).toEqual(NEWEST);
  api.answer(aList([aSession({ title: "Newer" })]));

  await expect(await canvas.findByRole("link", { name: "Newer" })).toBeVisible();
  await expect(api.asked).toHaveLength(3);
}

async function goToASessionAndBack({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  await mount(<App router={routerAt("/", routesTo(api, new ThemeChoicesInMemory(), server))} />);
  api.answer(aList([aSession({ title: "Newest" })]));

  await userEvent.click(await canvas.findByRole("link", { name: "Newest" }));
  await expect(await canvas.findByRole("heading", { level: 1, name: "Session" })).toBeVisible();
  await expect(canvas.getByRole("main")).toHaveFocus();
  await waitFor((): Promise<void> => expect(api.details.asked).toEqual([aSession().id]));
  api.details.answer(aDetailedSession({ title: "Newest, as a whole" }));
  await expect(await canvas.findByRole("heading", { level: 1, name: "Newest, as a whole" })).toBeVisible();
  // Nothing shows the list now, so the news waits for it.
  server.gate.askForNews(SESSION_LISTS);
  await expect(api.asked).toHaveLength(1);
  // The name of the tool is the way back, because the page itself has no link to the list.
  await expect(within(canvas.getByRole("main")).queryByRole("link", { name: /sessions/i })).toBeNull();
  await userEvent.click(canvas.getByRole("link", { name: "claude-lens" }));
  await waitFor((): Promise<void> => expect(api.asked).toEqual([NEWEST, NEWEST]));
  api.answer(aList([aSession({ title: "Newer" })]));

  await expect(await canvas.findByRole("link", { name: "Newer" })).toBeVisible();
  await expect(api.asked).toHaveLength(2);
}

async function expectSessionInView({ canvas, canvasElement, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<App router={routerAt(`/sessions/${aSession().id}`, routesTo(api))} />);
  api.readings.answer(aReading());
  await expect(await canvas.findByText("Transcripts up to date")).toBeVisible();
  api.details.answer(
    aDetailedSession({
      running: "running",
      models: [...aDetailedSession().models, { id: "claude-haiku-5-5", name: "Haiku 5.5" }],
      calls: 4,
      usage: anotherUsage({ callsWithoutPrice: 1 }),
      missingPrices: [{ unknown: "model", calls: 1 }],
      branchedFrom: anOriginal(),
    }),
  );
  await waitFor((): Promise<void> => expect(api.seriesRequests.inFlight).toBe(1));
  api.seriesRequests.answer(aSeries([{ bite: 20_000 }, { bite: 40_000 }, { callsWithoutPrice: 1 }, { bite: 20_000 }]));
  await waitFor((): Promise<void> => expect(canvasElement.querySelectorAll(DASHED_LINE)).toHaveLength(2));
  await expect(canvas.getAllByText(/^Dashed: at least this much/)).toHaveLength(2);
  await expect(canvas.getByRole("button", { name: "Stop claude-lens" })).toBeVisible();

  const [facts, growth, tokens]: DOMRect[] = ["Facts", "Over time", "Tokens"].map((name: string): DOMRect =>
    canvas.getByRole("region", { name }).getBoundingClientRect(),
  );

  await expect(window.innerHeight).toBe(WINDOW_HEIGHT);
  if (window.innerWidth === WIDE_WINDOW) {
    await expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(WINDOW_HEIGHT);
    await expect(facts?.top).toBe(growth?.top);
    await expect(facts?.right).toBeLessThan(growth?.left ?? Number.NaN);
  } else {
    await expect(facts?.bottom).toBeLessThan(growth?.top ?? Number.NaN);
    await expect(facts?.left).toBe(growth?.left);
  }
  await expect(growth?.bottom).toBeLessThan(tokens?.top ?? Number.NaN);
  await expect(tokens?.left).toBe(growth?.left);
}

async function goToTheMeaningAndBack({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const router: DataRouter = routerAt("/", routesTo(api));
  await mount(<App router={router} />);
  api.answer(aList([aSession({ title: "Newest" })]));
  const panel: HTMLElement = await canvas.findByRole("region", { name: "Last active first" });
  const link: HTMLElement = within(panel).getByRole("link", { name: "What BITE and Cost mean" });
  // The head of the panel, and not the names of the figures.
  await expect(within(panel).getByRole("heading").parentElement).toContainElement(link);

  await userEvent.click(link);
  await expect(await canvas.findByRole("heading", { level: 1, name: "What BITE and Cost mean" })).toBeVisible();
  await expect(router.state.location.pathname).toBe("/figures");
  await expect(canvas.getByRole("main")).toHaveFocus();
  await expect(api.asked).toHaveLength(1);
  await expect(api.details.asked).toEqual([]);
  await router.navigate(-1);

  await expect(await canvas.findByRole("link", { name: "Newest" })).toBeVisible();
  await waitFor((): Promise<void> => expect(api.asked).toHaveLength(2));
}

async function goToTheSettingsAndBack({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  const server: ServerAnswers = heldAnswers(api);
  askAtNews(live, server.gate, { hidden: false });
  const router: DataRouter = routerAt("/", routesTo(api, new ThemeChoicesInMemory(), server, live));
  await mount(<App router={router} />);
  api.answer(aList([aSession({ title: "Newest" })]));
  await canvas.findByRole("link", { name: "Newest" });
  const settings: HTMLElement = canvas.getByRole("link", { name: "Settings" });
  await expect(settings).not.toHaveAttribute("aria-current");
  await expect(api.settingsRequests.asked).toHaveLength(0);

  await userEvent.click(settings);
  await expect(await canvas.findByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(router.state.location.pathname).toBe("/settings");
  await expect(canvas.getByRole("main")).toHaveFocus();
  await expect(settings).toHaveAttribute("aria-current", "page");
  await waitFor((): Promise<void> => expect(api.settingsRequests.asked).toHaveLength(1));
  api.settingsRequests.answer(someSettings());
  api.readings.answer(aReading());
  await canvas.findByRole("region", { name: "History" });

  live.send({ kind: "sessions", sessionIds: null });
  live.send({ kind: "running" });
  live.send({ kind: "reading" });
  await waitFor((): Promise<void> => expect(api.readings.asked.length).toBeGreaterThan(1));
  await expect(api.settingsRequests.asked).toHaveLength(1);
  live.send({ kind: "everything" });
  await waitFor((): Promise<void> => expect(api.settingsRequests.asked).toHaveLength(2));
  // One that comes during a request leads to no second one beside it.
  live.send({ kind: "everything" });
  await expect(api.settingsRequests.inFlight).toBe(1);
  api.settingsRequests.answer(someSettings({ history: { databaseInBytes: 1_340_000_000 } }));
  await expect(await canvas.findByText(/^1\.34\sGB$/)).toBeVisible();

  await userEvent.click(canvas.getByRole("link", { name: "claude-lens" }));
  await expect(await canvas.findByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
}

async function chooseInBothPlaces({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const themeChoices = new ThemeChoicesInMemory();
  await mount(<App router={routerAt("/settings", routesTo(new ApiInMemory(), themeChoices))} />);

  await userEvent.click(canvas.getByRole("radio", { name: "Dark" }));
  await userEvent.click(canvas.getByRole("button", { name: "Theme and colors" }));
  await expect(canvas.getByRole("combobox", { name: "Theme" })).toHaveDisplayValue("Dark");
  await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Color vision" }), "Tritan (weak blue)");

  await expect(canvas.getByRole("radio", { name: "Tritan (weak blue)" })).toBeChecked();
  await expect(themeChoices.load()).toEqual({ theme: "dark", colorVision: "tritan" });

  const stop: () => void = followSavedChoice(document.documentElement, themeChoices);
  themeChoices.chooseElsewhere({ theme: "light", colorVision: "protan" });

  await waitFor((): Promise<void> => expect(canvas.getByRole("radio", { name: "Light" })).toBeChecked());
  await expect(canvas.getByRole("radio", { name: "Protan (weak red)" })).toBeChecked();
  await expect(canvas.getByRole("combobox", { name: "Theme" })).toHaveDisplayValue("Light");
  await expect(document.documentElement).toHaveAttribute("data-theme", "light");
  stop();
}

async function openAndCloseTheExplanation({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<App router={routerAt("/", routesTo(api))} />);
  api.answer(aList([aSession({ title: "First", isIncomplete: true })]));
  const mark: HTMLElement = await canvas.findByRole("button", { name: "Incomplete" });
  const explanation: HTMLElement = canvas.getByText(/^Incomplete: a part of this session/);

  await pressWithRealMouse(mark);
  await expect(explanation).toBeVisible();
  // Only the window loses the focus, so nothing else gets it.
  mark.blur();
  await expect(explanation).toBeVisible();
  // The browser gives the focus to the part of the page that holds the text.
  await pressWithRealMouse(explanation);
  await expect(canvas.getByRole("main")).toHaveFocus();
  await expect(explanation).toBeVisible();
  mark.focus();
  await expect(explanation).toBeVisible();
  await pressOnRealKeyboard("{Escape}");
  await expect(explanation).not.toBeVisible();

  // A browser may leave the focus where it is when a button is pressed with the mouse.
  mark.blur();
  mark.click();
  await expect(explanation).toBeVisible();
  canvas.getByRole("link", { name: "First" }).focus();
  await expect(explanation).not.toBeVisible();
}

async function comeBackDuringARequest({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  const router: DataRouter = routerAt("/", routesTo(api, new ThemeChoicesInMemory(), server));
  await mount(<App router={router} />);

  await router.navigate("/sessions/made-up");
  await canvas.findByRole("heading", { level: 1, name: "Session" });
  server.gate.askForNews(SESSION_LISTS);
  await router.navigate(-1);
  await canvas.findByRole("heading", { level: 1, name: "Sessions" });
  await expect(api.asked).toHaveLength(1);
  api.answer(aList([aSession({ title: "Before the change" })]));
  await canvas.findByRole("link", { name: "Before the change" });
  await expect(api.inFlight).toBe(1);
  api.answer(aList([aSession({ title: "After the change" })]));

  await expect(await canvas.findByRole("link", { name: "After the change" })).toBeVisible();
  await expect(api.asked).toHaveLength(2);
}

async function goBetweenSessions({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const router: DataRouter = routerAt("/sessions/first", routesTo(api));
  await mount(<App router={router} />);
  api.details.answer(aDetailedSession({ id: "first", title: "First" }));
  await canvas.findByRole("heading", { level: 1, name: "First" });

  await router.navigate("/sessions/second");
  await expect(await canvas.findByRole("heading", { level: 1, name: "Session" })).toBeVisible();
  await waitFor((): Promise<void> => expect(api.details.inFlight).toBe(1));
  api.details.fail(new ServerFailureError());
  await canvas.findByRole("alert");
  await router.navigate("/sessions/first");
  await expect(await canvas.findByRole("heading", { level: 1, name: "First" })).toBeVisible();
  await waitFor((): Promise<void> => expect(api.details.asked).toEqual(["first", "second", "first"]));
  api.details.answer(aDetailedSession({ id: "first", title: "First, later" }));
  await canvas.findByRole("heading", { level: 1, name: "First, later" });
  await router.navigate("/sessions/third");

  // The failure of the second session says nothing of the third one.
  await expect(await canvas.findByText("Loading the session...")).toBeVisible();
  await expect(canvas.queryByRole("alert")).toBeNull();
  await waitFor((): Promise<void> => expect(api.details.asked).toEqual(["first", "second", "first", "third"]));
}

async function followOneSession({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  const server: ServerAnswers = heldAnswers(api);
  askAtNews(live, server.gate, { hidden: false });
  await mount(<App router={routerAt("/sessions/shown", routesTo(api, new ThemeChoicesInMemory(), server, live))} />);
  api.details.answer(null);
  await canvas.findByText(/^claude-lens does not know this session/);

  live.send({ kind: "sessions", sessionIds: null });
  await waitFor((): Promise<void> => expect(api.details.asked).toHaveLength(2));
  api.details.answer(null);
  await waitFor((): Promise<void> => expect(server.client.isFetching({ queryKey: DETAILS_OF_SESSIONS })).toBe(0));
  live.send({ kind: "sessions", sessionIds: ["another", "shown"] });
  await waitFor((): Promise<void> => expect(api.details.asked).toHaveLength(3));
  // News during a request leads to one more request after it, however much there is of it.
  live.send({ kind: "running" });
  live.send({ kind: "sessions", sessionIds: ["shown"] });
  api.details.answer(aDetailedSession({ id: "shown", title: "Just begun" }));
  await canvas.findByRole("heading", { level: 1, name: "Just begun" });
  await waitFor((): Promise<void> => expect(api.details.asked).toHaveLength(4));
  api.details.answer(aDetailedSession({ id: "shown", title: "Just begun", running: "running" }));

  await expect(await canvas.findByText("Running")).toBeVisible();
  await expect(api.details.asked).toEqual(["shown", "shown", "shown", "shown"]);
  // The calls over time are asked for once the session is known, and again when its calls can have changed.
  await expect(api.seriesRequests.asked).toHaveLength(1);
  api.seriesRequests.answer(aSeries([{}, {}]));
  await canvas.findAllByRole("img");
  live.send({ kind: "running" });
  live.send({ kind: "sessions", sessionIds: ["another"] });
  for (const requests of [5, 6]) {
    await waitFor((): Promise<void> => expect(api.details.asked).toHaveLength(requests));
    api.details.answer(aDetailedSession({ id: "shown", title: "Just begun", running: "running" }));
  }
  await waitFor((): Promise<void> => expect(server.client.isFetching({ queryKey: DETAILS_OF_SESSIONS })).toBe(0));
  await expect(api.seriesRequests.asked).toHaveLength(1);
  live.send({ kind: "sessions", sessionIds: ["shown"] });
  await waitFor((): Promise<void> => expect(api.seriesRequests.asked).toHaveLength(2));
  await expect(api.seriesRequests.asked.map(({ id }: SeriesQuestion): string => id)).toEqual(["shown", "shown"]);

  // What was held of a session that was gone meanwhile is asked for anew when it comes back.
  api.seriesRequests.answer(aSeries([{}, {}]));
  api.details.answer(null);
  await canvas.findByText(/^claude-lens does not know this session/);
  live.send({ kind: "sessions", sessionIds: ["shown"] });
  await waitFor((): Promise<void> => expect(api.details.inFlight).toBe(1));
  await expect(api.seriesRequests.asked).toHaveLength(2);
  api.details.answer(aDetailedSession({ id: "shown", title: "Back again" }));
  await canvas.findByRole("heading", { level: 1, name: "Back again" });
  await waitFor((): Promise<void> => expect(api.seriesRequests.asked).toHaveLength(3));
  await expect(api.asked).toEqual([]);
}

async function followToTheOriginal({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  const server: ServerAnswers = heldAnswers(api);
  askAtNews(live, server.gate, { hidden: false });
  await mount(<App router={routerAt("/sessions/branch", routesTo(api, new ThemeChoicesInMemory(), server, live))} />);
  const branch = (original: Partial<OriginalSession>): SessionDetails =>
    aDetailedSession({ id: "branch", title: "Branch", branchedFrom: anOriginal({ id: "original", ...original }) });

  // The history got to know the original after it had worked out this answer.
  live.send({ kind: "sessions", sessionIds: ["original"] });
  api.details.answer(branch({ title: null, isInHistory: false }));
  await expect(await canvas.findByText("original")).toBeVisible();
  await expect(canvas.queryByRole("link", { name: "original" })).toBeNull();
  await waitFor((): Promise<void> => expect(api.details.asked).toHaveLength(2));
  api.details.answer(branch({ title: null }));
  await canvas.findByRole("link", { name: "Untitled session original" });
  live.send({ kind: "sessions", sessionIds: ["original"] });
  await waitFor((): Promise<void> => expect(api.details.asked).toHaveLength(3));
  api.details.answer(branch({ title: "Original" }));
  await userEvent.click(await canvas.findByRole("link", { name: "Original" }));

  await waitFor((): Promise<void> => expect(api.details.asked).toEqual(["branch", "branch", "branch", "original"]));
  api.details.answer(aDetailedSession({ id: "original", title: "Original" }));
  await expect(await canvas.findByRole("heading", { level: 1, name: "Original" })).toBeVisible();
  await expect(canvas.queryByText("Branched from")).toBeNull();
}

async function followTheServer({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  const server: ServerAnswers = heldAnswers(api);
  askAtNews(live, server.gate, { hidden: false });
  await mount(<App router={routerAt("/", routesTo(api, new ThemeChoicesInMemory(), server, live))} />);

  live.send({ kind: "sessions", sessionIds: ["made-up"] });
  live.send({ kind: "running" });
  await expect(api.asked).toHaveLength(1);
  api.answer(aList([aSession({ title: "First", running: "running" })]));
  await canvas.findByRole("link", { name: "First" });
  await waitFor((): Promise<void> => expect(api.asked).toHaveLength(2));
  api.answer(aList([aSession({ title: "Second", running: "running" })]));
  await canvas.findByRole("link", { name: "Second" });
  await expect(api.inFlight).toBe(0);

  live.become("lost");
  await expect(await canvas.findByText(/^No updates, so this page can be out of date/)).toBeVisible();
  await expect(canvas.getByText("Not known whether it runs")).toBeVisible();
  live.become("open");
  live.send({ kind: "everything" });
  await waitFor((): Promise<void> => expect(api.asked).toHaveLength(3));
  api.answer(aList([aSession({ title: "Third" })]));

  await expect(await canvas.findByRole("link", { name: "Third" })).toBeVisible();
  await expect(canvas.queryByText(/^No updates/)).toBeNull();
  // The state of the reading was asked for at the start, and everything includes it.
  api.readings.answer(
    aReading({ filesSetAside: anExcerpt([{ sessionId: "made-up", agentId: null, failure: aFailure() }]) }),
  );
  await expect(await canvas.findByText(/^1 transcript could not be saved in full/)).toBeVisible();
  await waitFor((): Promise<void> => expect(api.readings.asked).toHaveLength(2));
}

async function stopTheServer({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  await mount(<App router={routerAt("/", routesTo(api, new ThemeChoicesInMemory(), heldAnswers(api), live))} />);
  api.answer(aList([aSession()]));
  await canvas.findByRole("rowheader");

  await userEvent.click(canvas.getByRole("button", { name: "Stop claude-lens" }));
  await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
  api.stops.answer({ stopping: true });

  await expect(await canvas.findByText(/^claude-lens has stopped/)).toHaveTextContent(
    /^claude-lens has stopped\. Start it again with claude-lens start\.$/,
  );
  await expect(canvas.queryByRole("dialog")).toBeNull();
  await expect(canvas.getByRole("rowheader")).toHaveTextContent("Not known whether it runs");
  await expect(live.connection).toBe("stopped");
}

async function expectPlaceToBeKept({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  const router: DataRouter = routerAt("/", routesTo(api));
  // Enough to be longer than the window, and no more: a long list is slow to draw while the waits below look at it.
  const sessions: SessionSummary[] = Array.from({ length: 20 }, (_: unknown, index: number): SessionSummary =>
    aSession({ id: `made-up-${index}`, title: `Session ${index}` }),
  );
  await mount(<App router={router} />);
  api.answer(aList(sessions, "a-place"));
  await canvas.findByRole("link", { name: "Older sessions" });
  // The end of the list, where the link to the older sessions stands.
  window.scrollTo(0, document.documentElement.scrollHeight);
  const leftPlace: number = window.scrollY;
  await expect(leftPlace).toBeGreaterThan(0);

  await router.navigate("/?before=a-place");
  await waitFor((): Promise<void> => expect(api.inFlight).toBe(1));
  api.answer(aList(sessions));
  const newest: HTMLElement = await canvas.findByRole("link", { name: "Newest sessions" });
  await expect(window.scrollY).toBe(0);
  // The link goes with its part of the list, so the frame has to move the focus once more.
  newest.focus();
  await router.navigate(-1);

  await canvas.findByRole("link", { name: "Older sessions" });
  await waitFor((): Promise<void> => expect(canvas.getByRole("main")).toHaveFocus());
  await expect(window.scrollY).toBe(leftPlace);
  // The accessibility check that follows counts a link that is half behind a bar as too small to press.
  window.scrollTo(0, 0);
}

// Whether they fit is left to the check that follows every story.
async function showLongWords({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const word: string = "word".repeat(75);
  const page: React.ReactElement = (
    <Page title={word}>
      <p>https://example.com/{word}</p>
    </Page>
  );
  const routes: RouteObject[] = framedRoutes([{ index: true, element: page }], {
    themeChoices: new ThemeChoicesInMemory(),
  });

  await mount(<App router={routerAt("/", routes)} />);

  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(word);
  // With "anywhere", this story would pass too, but a table that is too wide would cut its numbers in two instead of
  // failing the check.
  await expect(getComputedStyle(canvas.getByRole("main")).overflowWrap).toBe("break-word");
}

async function expectErrorInFrame({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const routes: RouteObject[] = framedRoutes([{ index: true, element: <Failing /> }], {
    themeChoices: new ThemeChoicesInMemory(),
  });
  await mount(<App router={routerAt("/", routes)} />);
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Something went wrong");
  await expect(canvas.getByRole("link", { name: "claude-lens" })).toBeVisible();
}

async function expectMistakeToShow({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<App router={routerAt("/", routesTo(api))} />);

  api.fail(new TypeError("This request fails on purpose."));

  await expect(await canvas.findByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
}

async function expectMistakeOfReadingToShow({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<App router={routerAt("/", routesTo(api))} />);

  api.readings.fail(new TypeError("This request fails on purpose."));

  await expect(await canvas.findByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
  await expect(canvas.getByRole("contentinfo")).toHaveTextContent("Reading not known");
}

function shorterSideOf(element: HTMLElement): number {
  const { width, height }: DOMRect = element.getBoundingClientRect();

  return Math.min(width, height);
}

function Failing(): React.ReactElement {
  throw new Error("This page fails on purpose.");
}

function routesTo(
  api: ApiInMemory,
  themeChoices: ThemeChoices = new ThemeChoicesInMemory(),
  server: ServerAnswers = heldAnswers(api),
  live: LiveUpdatesInMemory = new LiveUpdatesInMemory(),
): RouteObject[] {
  return appRoutes({ themeChoices, server, live, formats: new Formats("en-US", "UTC") });
}

function routerAt(address: string, routes: RouteObject[]): DataRouter {
  return createMemoryRouter(routes, { initialEntries: [address] });
}
