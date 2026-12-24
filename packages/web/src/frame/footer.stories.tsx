import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Footer } from "./footer";

/** The footer as it stands below every page. */
export const Default: StoryObj<typeof Footer> = { play: expectPromise };

export default { component: Footer } satisfies Meta<typeof Footer>;

async function expectPromise({ canvas }: StoryContext<unknown>): Promise<void> {
  await expect(canvas.getByRole("contentinfo")).toHaveTextContent("only on this computer");
}
