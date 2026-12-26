import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Logo, LogoProps } from "./logo";

// In pixels of the file, and in steps of one color channel from 0 to 255.
const SIDE_OF_ICON = 32;
const LARGEST_DIFFERENCE = 64;

/** The logo where the name of the tool does not stand beside it. A screen reader reads its name instead. */
export const OnItsOwn: StoryObj<typeof Logo> = { args: { name: "claude-lens" }, play: expectNamedImage };

/**
 * The two files of the icon of the tab, which show the same. Each computer can draw an edge a little differently, but where
 * an icon was not made anew after a change of the logo, single pixels differ far more.
 */
export const IconOfTheTab: StoryObj<typeof Logo> = { play: compareTheFiles };

export default { component: Logo } satisfies Meta<typeof Logo>;

async function expectNamedImage({ canvas }: StoryContext<LogoProps>): Promise<void> {
  await expect(canvas.getByRole("img", { name: "claude-lens" })).toBeVisible();
}

async function compareTheFiles(): Promise<void> {
  const drawn: Uint8ClampedArray = await pixelsOf(new URL("./tab-icon.svg", import.meta.url));

  const made: Uint8ClampedArray = await pixelsOf(new URL("./tab-icon.png", import.meta.url));

  const differences: number[] = Array.from(drawn, (channel: number, index: number): number =>
    Math.abs(channel - (made[index] ?? 0)),
  );
  await expect(Math.max(...differences)).toBeLessThan(LARGEST_DIFFERENCE);
}

async function pixelsOf(file: URL): Promise<Uint8ClampedArray> {
  const image = new Image();
  image.src = file.href;
  await image.decode();
  const canvas: HTMLCanvasElement = document.createElement("canvas");
  canvas.width = SIDE_OF_ICON;
  canvas.height = SIDE_OF_ICON;
  const context: CanvasRenderingContext2D | null = canvas.getContext("2d");
  if (context === null) {
    throw new Error("The browser gives no place to draw the icon.");
  }
  context.drawImage(image, 0, 0);

  return context.getImageData(0, 0, SIDE_OF_ICON, SIDE_OF_ICON).data;
}
