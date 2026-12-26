import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, RouteObject } from "react-router";
import { expect, userEvent } from "storybook/test";

import { ApiInMemory } from "./api/api-in-memory.test-helper";
import { heldAnswers } from "./api/server-answers.test-helper";
import { aList, aSession } from "./api/session-list.test-helper";
import { App, AppProps } from "./app";
import { Formats } from "./figures";
import { LiveUpdatesInMemory } from "./live/live-updates-in-memory.test-helper";
import { appRoutes } from "./routes";
import { contrastOf } from "./theme/contrast.test-helper";
import { ThemeChoice } from "./theme/theme-choice";
import { ThemeChoicesInMemory } from "./theme/theme-choices.test-helper";
import { inEverySet } from "./theme/theme-colors.test-helper";
import { SessionSummary } from "@claude-lens/contract";

// Browsers place an element at a fraction of a pixel.
const UNSEEN_PIXELS = 1;
const SEEN_AS_A_SHAPE = 3;
const LARGE_TEXT = "24px";

/**
 * A long page that is cut off from the server, so that a notice makes the header higher. The header and the footer stay in
 * view, and whatever the Tab key reaches in the page, on the way down and back up, comes to rest between them.
 */
export const BetweenTheBars: StoryObj<typeof App> = { play: walkDownAndUp };

/**
 * What has the focus is outlined so that it can be seen, in every set of colors: on the bar at the top, where the color of
 * the focus would be too dark in the light themes, and in what opens from the bar and stands on the page.
 */
export const OutlineInEverySet: StoryObj<typeof App> = { play: expectOutlinesToBeSeen };

/** A user with a large text and a page that is cut off. Whether all of it fits is left to the check that follows. */
export const LargeText: StoryObj<typeof App> = { beforeEach: enlargeText, play: openTheMenu };

export default { component: App } satisfies Meta<typeof App>;

type Canvas = StoryContext<AppProps>["canvas"];
type Mount = StoryContext<AppProps>["mount"];

async function walkDownAndUp({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount);
  live.become("lost");
  await canvas.findByText(/^No updates/);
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
  await expect(canvas.getByRole("main").getBoundingClientRect().bottom).toBeLessThanOrEqual(footerTop(canvas));
}

async function expectOutlinesToBeSeen({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  await showApp(mount, "/no/such/page", new ApiInMemory(), new LiveUpdatesInMemory());
  const bar: Element = canvas.getByRole("link", { name: "claude-lens" }).parentElement ?? document.body;
  const skip: HTMLElement = canvas.getByRole("button", { name: "Skip to the content" });
  const menu: HTMLElement = canvas.getByRole("button", { name: "Theme and colors" });
  const stop: HTMLElement = canvas.getByRole("button", { name: "Stop claude-lens" });
  const onTheBar: HTMLElement[] = [skip, canvas.getByRole("link", { name: "claude-lens" }), menu, stop];
  // A key before the first focus has the browser outline what gets the focus.
  await userEvent.tab();

  await inEverySet(async (set: ThemeChoice): Promise<void> => {
    for (const element of onTheBar) {
      await expectOutlineToBeSeen(element, bar, set);
    }
    await userEvent.click(menu);
    for (const name of ["Theme", "Colors"]) {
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

function enlargeText(): () => void {
  const { style }: HTMLElement = document.documentElement;
  style.fontSize = LARGE_TEXT;

  return (): void => {
    style.fontSize = "";
  };
}

async function openTheMenu({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const live: LiveUpdatesInMemory = await showLongList(canvas, mount);
  live.become("lost");
  await canvas.findByText(/^No updates/);

  await userEvent.click(canvas.getByRole("button", { name: "Theme and colors" }));

  await expect(canvas.getByRole("combobox", { name: "Colors" })).toBeVisible();
  await expect(getComputedStyle(document.documentElement).fontSize).toBe(LARGE_TEXT);
}

async function showLongList(canvas: Canvas, mount: Mount): Promise<LiveUpdatesInMemory> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  const sessions: SessionSummary[] = Array.from({ length: 10 }, (_: unknown, index: number): SessionSummary =>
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

async function expectFocusBetweenTheBars(canvas: Canvas): Promise<void> {
  const { top, bottom }: DOMRect = (document.activeElement ?? document.body).getBoundingClientRect();
  const header: DOMRect = canvas.getByRole("banner").getBoundingClientRect();
  const footer: DOMRect = canvas.getByRole("contentinfo").getBoundingClientRect();

  await expect(Math.abs(header.top)).toBeLessThan(UNSEEN_PIXELS);
  await expect(Math.abs(footer.bottom - window.innerHeight)).toBeLessThan(UNSEEN_PIXELS);
  await expect(top).toBeGreaterThanOrEqual(header.bottom);
  await expect(bottom).toBeLessThanOrEqual(footer.top);
}

function footerTop(canvas: Canvas): number {
  return canvas.getByRole("contentinfo").getBoundingClientRect().top + UNSEEN_PIXELS;
}

async function expectOutlineToBeSeen(element: HTMLElement, ground: Element, set: ThemeChoice): Promise<void> {
  element.focus();
  const { outlineColor, outlineStyle }: CSSStyleDeclaration = getComputedStyle(element);
  const { backgroundColor }: CSSStyleDeclaration = getComputedStyle(ground);

  await expect(outlineStyle).toBe("solid");
  await expect(
    contrastOf(outlineColor, backgroundColor),
    `${element.outerHTML} in ${set.theme}, ${set.colorVision}`,
  ).toBeGreaterThanOrEqual(SEEN_AS_A_SHAPE);
}
