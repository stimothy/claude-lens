import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter, RouteObject } from "react-router";
import { expect, userEvent } from "storybook/test";

import { App, AppProps } from "./app";
import { framedRoutes } from "./frame";
import { appRoutes } from "./routes";
import { ThemeChoicesInMemory } from "./theme/theme-choices.test-helper";

const themeChoices = new ThemeChoicesInMemory();

/** The first page in its frame. The Tab key reaches everything in it, and the first button leads past the header. */
export const FirstPage: StoryObj<typeof App> = {
  args: { router: routerAt("/", appRoutes(themeChoices)) },
  play: walkThroughByKeyboard,
};

/** An address without a page, from which the user gets back to the first page. */
export const UnknownAddress: StoryObj<typeof App> = {
  args: { router: routerAt("/no/such/page", appRoutes(themeChoices)) },
  play: returnToFirstPage,
};

/** A page that fails, inside the frame, which stays. */
export const FailingPage: StoryObj<typeof App> = {
  args: { router: routerAt("/", framedRoutes([{ index: true, element: <Failing /> }], themeChoices)) },
  play: expectErrorInFrame,
};

export default { component: App } satisfies Meta<typeof App>;

async function walkThroughByKeyboard({ canvas }: StoryContext<AppProps>): Promise<void> {
  const skip: HTMLElement = canvas.getByRole("button", { name: "Skip to the content" });
  const theme: HTMLElement = canvas.getByRole("combobox", { name: "Theme" });
  const colors: HTMLElement = canvas.getByRole("combobox", { name: "Colors" });
  await expect(canvas.getByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
  await expect(document.head).toContainHTML("<title>Sessions - claude-lens</title>");
  await expect(canvas.getByRole("contentinfo")).toBeVisible();

  for (const next of [skip, canvas.getByRole("link", { name: "claude-lens" }), theme, colors]) {
    await userEvent.tab();
    await expect(next).toHaveFocus();
  }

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

async function returnToFirstPage({ canvas }: StoryContext<AppProps>): Promise<void> {
  await expect(canvas.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();

  await userEvent.click(canvas.getByRole("link", { name: "Go to the first page" }));

  await expect(await canvas.findByRole("heading", { level: 1, name: "Sessions" })).toBeVisible();
}

async function expectErrorInFrame({ canvas }: StoryContext<AppProps>): Promise<void> {
  await expect(canvas.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
  await expect(canvas.getByRole("link", { name: "claude-lens" })).toBeVisible();
}

function Failing(): React.ReactElement {
  throw new Error("This page fails on purpose.");
}

function routerAt(address: string, routes: RouteObject[]): DataRouter {
  return createMemoryRouter(routes, { initialEntries: [address] });
}
