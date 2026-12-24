import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter, RouteObject } from "react-router";
import { expect, userEvent } from "storybook/test";

import { App, AppProps } from "./app";
import { framedRoutes, Page } from "./frame";
import { appRoutes } from "./routes";
import { ThemeChoicesInMemory } from "./theme/theme-choices.test-helper";

// In CSS pixels. The accessibility check asks for the same, but not of a field that stands inside its label.
const LEAST_SIZE_FOR_TOUCH = 24;

/** The first page in its frame. The Tab key reaches everything in it, and the first button leads past the header. */
export const FirstPage: StoryObj<typeof App> = { play: walkThroughByKeyboard };

/** An address without a page, inside the frame. A link leads back to the first page, and the focus follows to it. */
export const UnknownAddress: StoryObj<typeof App> = { play: returnToFirstPage };

/** A page with a word and an address that are longer than a narrow window. They break instead of widening the page. */
export const LongWords: StoryObj<typeof App> = { play: showLongWords };

/** A page that fails, inside the frame, which stays. */
export const FailingPage: StoryObj<typeof App> = { play: expectErrorInFrame };

export default { component: App } satisfies Meta<typeof App>;

async function walkThroughByKeyboard({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const themeChoices = new ThemeChoicesInMemory();
  await mount(<App router={routerAt("/", appRoutes(themeChoices))} />);
  const skip: HTMLElement = canvas.getByRole("button", { name: "Skip to the content" });
  const theme: HTMLElement = canvas.getByRole("combobox", { name: "Theme" });
  const colors: HTMLElement = canvas.getByRole("combobox", { name: "Colors" });
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Sessions");
  await expect(document.head).toContainHTML("<title>Sessions - claude-lens</title>");
  await expect(canvas.getByRole("banner")).toBeVisible();
  await expect(canvas.getByRole("contentinfo")).toBeVisible();
  await expect(getComputedStyle(skip).clipPath).not.toBe("none");

  for (const next of [skip, canvas.getByRole("link", { name: "claude-lens" }), theme, colors]) {
    await userEvent.tab();
    await expect(next).toHaveFocus();
    await expect(getComputedStyle(next)).toMatchObject({ clipPath: "none", outlineStyle: "solid" });
    await expect(shorterSideOf(next)).toBeGreaterThanOrEqual(LEAST_SIZE_FOR_TOUCH);
  }
  await userEvent.tab();
  await expect(canvas.getByRole("main")).not.toHaveFocus();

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
  await mount(<App router={routerAt("/no/such/page", appRoutes(new ThemeChoicesInMemory()))} />);
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Page not found");
  await expect(canvas.getByRole("link", { name: "claude-lens" })).toBeVisible();
  await expect(document.body).toHaveFocus();

  await userEvent.click(canvas.getByRole("link", { name: "Go to the first page" }));

  await expect(await canvas.findByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
  await expect(canvas.getByRole("main")).toHaveFocus();
}

// Whether they fit is left to the check that follows every story.
async function showLongWords({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const word: string = "word".repeat(75);
  const page: React.ReactElement = (
    <Page title={word}>
      <p>https://example.com/{word}</p>
    </Page>
  );
  const routes: RouteObject[] = framedRoutes([{ index: true, element: page }], new ThemeChoicesInMemory());

  await mount(<App router={routerAt("/", routes)} />);

  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent(word);
  // With "anywhere", this story would pass too, but a table that is too wide would cut its numbers in two instead of
  // failing the check.
  await expect(getComputedStyle(canvas.getByRole("main")).overflowWrap).toBe("break-word");
}

async function expectErrorInFrame({ canvas, mount }: StoryContext<AppProps>): Promise<void> {
  const routes: RouteObject[] = framedRoutes([{ index: true, element: <Failing /> }], new ThemeChoicesInMemory());
  await mount(<App router={routerAt("/", routes)} />);
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Something went wrong");
  await expect(canvas.getByRole("link", { name: "claude-lens" })).toBeVisible();
}

function shorterSideOf(element: HTMLElement): number {
  const { width, height }: DOMRect = element.getBoundingClientRect();

  return Math.min(width, height);
}

function Failing(): React.ReactElement {
  throw new Error("This page fails on purpose.");
}

function routerAt(address: string, routes: RouteObject[]): DataRouter {
  return createMemoryRouter(routes, { initialEntries: [address] });
}
