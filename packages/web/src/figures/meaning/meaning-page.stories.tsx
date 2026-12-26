import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { MeaningPage } from "./meaning-page";

/** Everything that somebody has to know who sees BITE and Cost for the first time. */
export const EveryMeaning: StoryObj<typeof MeaningPage> = { play: expectEveryMeaning };

export default { component: MeaningPage } satisfies Meta<typeof MeaningPage>;

async function expectEveryMeaning({ canvas }: StoryContext<unknown>): Promise<void> {
  await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("What BITE and Cost mean");
  await expect(document.title).toBe("What BITE and Cost mean - claude-lens");

  for (const [name, text] of [
    ["BITE", /^BITE stands for Base Input Token Equivalent\. It counts every token by its price relative to a token/],
    [
      "Cost",
      /prices of the API, without the charge for web searches\. With a subscription it is an estimate and not what/,
    ],
    ["Which calls count", /branched in Claude Code shows only the calls that were made in it\./],
    ["Which calls count", /the calls of the turns that were rewound away still count/],
    ["The sign ≥", /^A figure with ≥ before it is at least that much\./],
  ] as const) {
    await expect(within(canvas.getByRole("region", { name })).getByText(text)).toBeVisible();
  }
}
