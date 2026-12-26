import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor } from "storybook/test";

import { pressOnRealKeyboard } from "./real-keyboard.test-helper";
import { MeaningOfFigures } from "./session-facts";

/** The line that says what the two main figures are. It begins folded, and the keyboard alone unfolds and folds it. */
export const UnfoldedWithTheKeyboard: StoryObj<typeof MeaningOfFigures> = { play: unfoldWithKeyboard };

export default { component: MeaningOfFigures } satisfies Meta<typeof MeaningOfFigures>;

async function unfoldWithKeyboard({ canvas }: StoryContext<unknown>): Promise<void> {
  const line: HTMLElement = canvas.getByText("What BITE and Cost mean");
  const bite: HTMLElement = canvas.getByText(
    "BITE stands for Base Input Token Equivalent. It counts every token by its price relative to a token of uncached input, so sessions can be compared whatever their model.",
  );
  const cost: HTMLElement = canvas.getByText(
    "Cost is what the tokens cost at the prices of the API, without the charge for web searches. With a subscription it is an estimate and not what you paid.",
  );
  await expect(line).toBeVisible();
  await expect(bite).not.toBeVisible();
  await expect(cost).not.toBeVisible();

  await userEvent.tab();
  await expect(line).toHaveFocus();
  await pressOnRealKeyboard("{Enter}");
  await waitFor((): Promise<void> => expect(bite).toBeVisible());
  await expect(cost).toBeVisible();
  await pressOnRealKeyboard("[Space]");
  await waitFor((): Promise<void> => expect(bite).not.toBeVisible());

  // The story ends unfolded, so that the checks that follow it see the sentences.
  await pressOnRealKeyboard("[Space]");
  await waitFor((): Promise<void> => expect(cost).toBeVisible());
}
