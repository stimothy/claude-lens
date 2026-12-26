import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, RouteObject } from "react-router";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ApiInMemory } from "./api/api-in-memory.test-helper";
import { heldAnswers } from "./api/server-answers.test-helper";
import { aList, aSession } from "./api/session-list.test-helper";
import { App, AppProps } from "./app";
import { Formats } from "./figures";
import { LiveUpdatesInMemory } from "./live/live-updates-in-memory.test-helper";
import { appRoutes } from "./routes";
import { contrastOf } from "./theme/contrast.test-helper";
import { enlargeText } from "./theme/large-text.test-helper";
import { ThemeChoice } from "./theme/theme-choice";
import { ThemeChoicesInMemory } from "./theme/theme-choices.test-helper";
import { inEverySet, shownColors } from "./theme/theme-colors.test-helper";
import { SessionSummary } from "@claude-lens/contract";

// Browsers place an element at a fraction of a pixel.
const UNSEEN_PIXELS = 1;
const SEEN_AS_A_SHAPE = 3;
const PIXELS_BELOW_THE_HEADER = 10;
const PIXELS_ABOVE_THE_FOOTER = 10;
const PIXELS_OUT_OF_VIEW = 300;
const PIXELS_SCROLLED = 500;
// The name, the link to the settings, the menu and the button that stops the server.
const THINGS_ON_A_NARROW_BAR = 4;
// Enough sessions to be longer than what the bars leave of a wide window, and no more, because a long list is slow to draw.
const LONGER_THAN_THE_VIEW = 20;
// Far more than a window is high, so that the page can be scrolled in both directions.
const LONGER_THAN_A_WINDOW = 40;

/**
 * A long page that is cut off from the server, so that a notice makes the header higher. The header and the footer stay in
 * view, and whatever the Tab key reaches in the page, on the way down and back up, comes to rest between them.
 */
export const BetweenTheBars: StoryObj<typeof App> = { play: walkDownAndUp };

/**
 * A bar that grows over what has the focus while nobody scrolls, as the header does when a notice appears. What has the focus
 * comes back into view, but not when the user has scrolled it away.
 */
export const BarThatGrows: StoryObj<typeof App> = { play: growTheBars };

/**
 * A page at its very top, which a header that grows pushes down. What has the focus would come to rest behind the footer and
 * comes back into view. What stood below the window before leaves the page at its top.
 */
export const PagePushedDown: StoryObj<typeof App> = { play: pushThePageDown };

/** What stands on the bar is always in view, so the page stays where it is when the Tab key reaches it. */
export const BarOverAScrolledPage: StoryObj<typeof App> = { play: goThroughTheBar };

/**
 * What has the focus is outlined so that it can be seen, in every set of colors: on the bar at the top, where the color of
 * the focus would be too dark in the light themes, and in what opens from the bar and stands on the page.
 */
export const OutlineInEverySet: StoryObj<typeof App> = { play: expectOutlinesToBeSeen };

/**
 * A user with a large text and a page that is cut off. The menu begins below its button and ends inside the window. That
 * nothing is too wide is left to the check that follows.
 */
export const LargeText: StoryObj<typeof App> = { beforeEach: enlargeText("24px"), play: openTheMenu };

/** The same with a text so large that the bar has two lines in the narrow window, and the button stands on the second. */
export const TextTwiceAsLarge: StoryObj<typeof App> = { beforeEach: enlargeText("32px"), play: openTheMenu };

/**
 * The first page and the one for the settings with a large text. Everything on the bar stays inside the window, also on a page
 * whose link is marked, with a color and with a line below it.
 */
export const BarInLargeText: StoryObj<typeof App> = { beforeEach: enlargeText("24px"), play: expectBarInsideTheWindow };

/** The menu of the theme closes when the keyboard leaves it in either direction, and the focus stays where the user put it. */
export const MenuLeftByKeyboard: StoryObj<typeof App> = { play: leaveTheMenu };

export default { component: App } satisfies Meta<typeof App>;

type Canvas = StoryContext<AppProps>["canvas"];
type Mount = StoryContext<AppProps>["mount"];

async function walkDownAndUp({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount);
  live.become("lost");
  await findNoticeInHeader(canvas);
  const newest: HTMLElement = canvas.getByRole("link", { name: "Session 0" });
  const last: HTMLElement = canvas.getByRole("link", { name: "Older sessions" });

  newest.focus();
  while (document.activeElement !== last) {
    await expectFocusBetweenTheBars(canvas);
    await userEvent.tab();
  }
  await expectFocusBetweenTheBars(canvas);
  await expect(window.scrollY).toBeGreaterThan(0);
  while (document.activeElement !== newest) {
    await userEvent.tab({ shift: true });
    await expectFocusBetweenTheBars(canvas);
  }

  window.scrollTo(0, document.documentElement.scrollHeight);
  await expect(canvas.getByRole("main").getBoundingClientRect().bottom).toBeLessThanOrEqual(
    footerStart(canvas) + UNSEEN_PIXELS,
  );
  scrollBack();
}

async function growTheBars({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount, LONGER_THAN_A_WINDOW);
  const link: HTMLElement = canvas.getByRole("link", { name: `Session ${LONGER_THAN_A_WINDOW / 2}` });
  link.focus();
  window.scrollBy(0, link.getBoundingClientRect().top - headerEnd(canvas) - PIXELS_BELOW_THE_HEADER);
  await expect(Math.abs(link.getBoundingClientRect().top - headerEnd(canvas) - PIXELS_BELOW_THE_HEADER)).toBeLessThan(
    UNSEEN_PIXELS,
  );

  live.become("lost");
  await findNoticeInHeader(canvas);
  await waitFor((): Promise<void> => expectFocusBetweenTheBars(canvas));

  window.scrollBy(0, link.getBoundingClientRect().bottom - footerStart(canvas) + PIXELS_ABOVE_THE_FOOTER);
  await expect(
    Math.abs(footerStart(canvas) - link.getBoundingClientRect().bottom - PIXELS_ABOVE_THE_FOOTER),
  ).toBeLessThan(UNSEEN_PIXELS);
  // No text of the footer needs so many lines at both widths, so the story gives it the height of a few.
  canvas.getByRole("contentinfo").style.minHeight = "6rem";
  await waitFor((): Promise<void> => expectFocusBetweenTheBars(canvas));

  live.become("open");
  await waitFor((): Promise<void> => expect(canvas.queryByText(/^No updates/)).toBeNull());
  window.scrollBy(0, link.getBoundingClientRect().bottom + PIXELS_OUT_OF_VIEW);
  live.become("lost");
  await findNoticeInHeader(canvas);
  await twoFrames();
  await expect(link).toHaveFocus();
  await expect(link.getBoundingClientRect().bottom).toBeLessThan(0);
  scrollBack();
}

async function pushThePageDown({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount, LONGER_THAN_A_WINDOW);
  const footer: HTMLElement = canvas.getByRole("contentinfo");
  const link: HTMLElement = canvas.getByRole("link", { name: "Session 2" });
  const farLink: HTMLElement = canvas.getByRole("link", { name: `Session ${LONGER_THAN_A_WINDOW - 1}` });
  footer.style.minHeight = `${window.innerHeight - link.getBoundingClientRect().bottom - PIXELS_ABOVE_THE_FOOTER}px`;
  await twoFrames();
  link.focus({ preventScroll: true });
  await expect(window.scrollY).toBe(0);
  await expectFocusBetweenTheBars(canvas);

  live.become("lost");
  await findNoticeInHeader(canvas);
  await twoFrames();
  await expectFocusBetweenTheBars(canvas);

  live.become("open");
  await waitFor((): Promise<void> => expect(canvas.queryByText(/^No updates/)).toBeNull());
  window.scrollTo(0, 0);
  farLink.focus({ preventScroll: true });
  live.become("lost");
  await findNoticeInHeader(canvas);
  await twoFrames();
  await expect(farLink).toHaveFocus();
  await expect(window.scrollY).toBe(0);
}

async function goThroughTheBar({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount, LONGER_THAN_A_WINDOW);
  await expectBarToLeaveThePage(canvas);

  live.become("lost");
  await findNoticeInHeader(canvas);

  await expectBarToLeaveThePage(canvas);
}

async function expectBarToLeaveThePage(canvas: Canvas): Promise<void> {
  window.scrollTo(0, PIXELS_SCROLLED);
  canvas.getByRole("button", { name: "Skip to the content" }).focus();
  await expect(window.scrollY).toBe(PIXELS_SCROLLED);
  for (const next of [
    canvas.getByRole("link", { name: "claude-lens" }),
    ...linksToPages(canvas),
    canvas.getByRole("button", { name: "Theme and colors" }),
    canvas.getByRole("button", { name: "Stop claude-lens" }),
  ]) {
    await userEvent.tab();
    await expect(next).toHaveFocus();
    await expect(window.scrollY, next.ariaLabel ?? next.textContent).toBe(PIXELS_SCROLLED);
  }
  // The accessibility check that follows counts a link that is half behind a bar as too small to press.
  window.scrollTo(0, 0);
}

async function expectOutlinesToBeSeen({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  await showApp(mount, "/no/such/page", new ApiInMemory(), new LiveUpdatesInMemory());
  const bar: Element = canvas.getByRole("link", { name: "claude-lens" }).parentElement ?? document.body;
  const skip: HTMLElement = canvas.getByRole("button", { name: "Skip to the content" });
  const menu: HTMLElement = canvas.getByRole("button", { name: "Theme and colors" });
  const stop: HTMLElement = canvas.getByRole("button", { name: "Stop claude-lens" });
  const name: HTMLElement = canvas.getByRole("link", { name: "claude-lens" });
  const onTheBar: HTMLElement[] = [skip, name, ...linksToPages(canvas), menu, stop];
  // A key before the first focus has the browser outline what gets the focus.
  await userEvent.tab();

  await inEverySet(async (set: ThemeChoice): Promise<void> => {
    for (const element of onTheBar) {
      await expectOutlineToBeSeen(element, bar, set);
    }
    await userEvent.click(menu);
    for (const name of ["Theme", "Color vision"]) {
      const field: HTMLElement = canvas.getByRole("combobox", { name });
      await expectOutlineToBeSeen(field, field.closest("[popover]") ?? bar, set);
    }
    await userEvent.click(menu);
    await userEvent.click(stop);
    const keepRunning: HTMLElement = canvas.getByRole("button", { name: "Keep running" });
    await expectOutlineToBeSeen(keepRunning, keepRunning.closest("dialog") ?? bar, set);
    await userEvent.click(keepRunning);
  });
}

async function openTheMenu({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount);
  live.become("lost");
  await findNoticeInHeader(canvas);
  await expectBarToLeaveThePage(canvas);
  const button: HTMLElement = canvas.getByRole("button", { name: "Theme and colors" });

  await userEvent.click(button);

  const colors: HTMLElement = canvas.getByRole("combobox", { name: "Color vision" });
  await expect(colors).toBeVisible();
  const { top, bottom }: DOMRect = (colors.closest("[popover]") ?? document.body).getBoundingClientRect();
  await expect(top).toBeGreaterThanOrEqual(button.getBoundingClientRect().bottom);
  await expect(bottom).toBeLessThanOrEqual(window.innerHeight);
}

async function expectBarInsideTheWindow({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const api = new ApiInMemory();
  await showApp(mount, "/", api, new LiveUpdatesInMemory());
  await expectBarToFit(canvas);
  const settings: HTMLElement = canvas.getByRole("link", { name: "Settings" });
  const [mark]: string[] = shownColors(["bar-mark"]);
  await expect(getComputedStyle(settings).color).not.toBe(mark);
  await expect(getComputedStyle(settings).borderBottomWidth).toBe("0px");

  await userEvent.click(settings);
  await canvas.findByRole("heading", { level: 1, name: "Settings" });

  await expect(settings).toHaveAttribute("aria-current", "page");
  await expect(getComputedStyle(settings)).toMatchObject({
    color: mark,
    borderBottomColor: mark,
    borderBottomStyle: "solid",
    borderBottomWidth: "2px",
  });
  await expectBarToFit(canvas);
}

async function expectBarToFit(canvas: Canvas): Promise<void> {
  const all: HTMLElement[] = [...canvas.getByRole("banner").querySelectorAll<HTMLElement>("a, button")].filter(
    (element: HTMLElement): boolean => element.checkVisibility(),
  );
  await expect(all.length).toBeGreaterThanOrEqual(THINGS_ON_A_NARROW_BAR);

  for (const element of all) {
    const { left, right }: DOMRect = element.getBoundingClientRect();
    await expect(left, element.outerHTML).toBeGreaterThanOrEqual(0);
    await expect(right, element.outerHTML).toBeLessThanOrEqual(document.documentElement.clientWidth);
  }
}

// A narrow window leaves out the one to the sessions, because the name of the tool leads there too.
function linksToPages(canvas: Canvas): HTMLElement[] {
  return within(canvas.getByRole("navigation", { name: "Pages" })).getAllByRole("link");
}

async function leaveTheMenu({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  await showApp(mount, "/no/such/page", new ApiInMemory(), new LiveUpdatesInMemory());
  const button: HTMLElement = canvas.getByRole("button", { name: "Theme and colors" });
  const theme: HTMLElement = canvas.getByLabelText("Theme");

  await userEvent.click(button);
  await userEvent.tab();
  await expect(theme).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect(button).toHaveFocus();
  await expect(theme).toBeVisible();
  await userEvent.tab({ shift: true });
  await expect(canvas.getByRole("link", { name: "Settings" })).toHaveFocus();
  await expect(theme).not.toBeVisible();

  await userEvent.click(button);
  for (const next of [
    theme,
    canvas.getByLabelText("Color vision"),
    canvas.getByRole("button", { name: "Stop claude-lens" }),
  ]) {
    await expect(theme).toBeVisible();
    await userEvent.tab();
    await expect(next).toHaveFocus();
  }
  await expect(theme).not.toBeVisible();
}

async function showLongList(
  canvas: Canvas,
  mount: Mount,
  length: number = LONGER_THAN_THE_VIEW,
): Promise<LiveUpdatesInMemory> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  const sessions: SessionSummary[] = Array.from({ length }, (_: unknown, index: number): SessionSummary =>
    aSession({ id: `made-up-${index}`, title: `Session ${index}` }),
  );
  await showApp(mount, "/", api, live);
  api.answer(aList(sessions, "a-place"));
  await canvas.findByRole("link", { name: "Older sessions" });

  return live;
}

async function showApp(mount: Mount, address: string, api: ApiInMemory, live: LiveUpdatesInMemory): Promise<void> {
  const routes: RouteObject[] = appRoutes({
    themeChoices: new ThemeChoicesInMemory(),
    server: heldAnswers(api),
    live,
    formats: new Formats("en-US", "UTC"),
  });

  await mount(<App router={createMemoryRouter(routes, { initialEntries: [address] })} />);
}

// The notice has its place in the header, where it stays in view.
async function findNoticeInHeader(canvas: Canvas): Promise<void> {
  await expect(await within(canvas.getByRole("banner")).findByText(/^No updates/)).toBeVisible();
}

// Gives the browser the time to lay out the page and to tell of it whatever watches its size.
async function twoFrames(): Promise<void> {
  for (let frame: number = 0; frame < 2; frame += 1) {
    await new Promise<number>((resolve: (time: number) => void): number => requestAnimationFrame(resolve));
  }
}

async function expectFocusBetweenTheBars(canvas: Canvas): Promise<void> {
  const { top, bottom }: DOMRect = (document.activeElement ?? document.body).getBoundingClientRect();
  const header: DOMRect = canvas.getByRole("banner").getBoundingClientRect();
  const footer: DOMRect = canvas.getByRole("contentinfo").getBoundingClientRect();

  await expect(Math.abs(header.top)).toBeLessThan(UNSEEN_PIXELS);
  await expect(Math.abs(footer.bottom - window.innerHeight)).toBeLessThan(UNSEEN_PIXELS);
  await expect(top).toBeGreaterThanOrEqual(header.bottom);
  await expect(bottom).toBeLessThanOrEqual(footer.top);
}

// The accessibility check that follows a story counts a link that is half behind a bar as too small to press.
function scrollBack(): void {
  window.scrollTo(0, 0);
}

function headerEnd(canvas: Canvas): number {
  return canvas.getByRole("banner").getBoundingClientRect().bottom;
}

function footerStart(canvas: Canvas): number {
  return canvas.getByRole("contentinfo").getBoundingClientRect().top;
}

async function expectOutlineToBeSeen(element: HTMLElement, ground: Element, set: ThemeChoice): Promise<void> {
  element.focus();
  const { outlineColor, outlineStyle, outlineWidth }: CSSStyleDeclaration = getComputedStyle(element);
  const { backgroundColor }: CSSStyleDeclaration = getComputedStyle(ground);

  await expect(outlineStyle).toBe("solid");
  await expect(outlineWidth).toBe("2px");
  await expect(
    contrastOf(outlineColor, backgroundColor),
    `${element.outerHTML} in ${set.theme}, ${set.colorVision}`,
  ).toBeGreaterThanOrEqual(SEEN_AS_A_SHAPE);
}
