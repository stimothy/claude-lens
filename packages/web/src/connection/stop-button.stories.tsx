import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor } from "storybook/test";

import { NoAnswerError, UnexpectedAnswerError } from "../api";
import { ApiInMemory } from "../api/api-in-memory.test-helper";
import { heldAnswers } from "../api/server-answers.test-helper";
import { LiveUpdatesInMemory } from "../live/live-updates-in-memory.test-helper";
import { StopButton, StopButtonProps } from "./stop-button";

/** The question before the stop. It can be left without a stop, and pressing "Stop" twice asks the server once. */
export const Question: StoryObj<typeof StopButton> = { play: answerTheQuestion };

/** A key that is held, or pressed twice, on the button itself. It opens the question and closes it, and stops nothing. */
export const KeyPressedTooLong: StoryObj<typeof StopButton> = { play: pressTooLong };

/** The question is left and opened again while the server has not answered. That sends no second request, and hides no failure. */
export const AskedAgain: StoryObj<typeof StopButton> = { play: askAgainWhileWaiting };

/** A server that does not agree, and then one that is gone. The question stays open and says so. */
export const NotStopped: StoryObj<typeof StopButton> = { play: expectReasons };

export default { component: StopButton } satisfies Meta<typeof StopButton>;

async function answerTheQuestion({ canvas, mount }: StoryContext<StopButtonProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  await mount(<StopButton server={heldAnswers(api)} live={live} />);
  const button: HTMLElement = canvas.getByRole("button", { name: "Stop claude-lens" });
  await expect(canvas.queryByRole("dialog")).toBeNull();

  await userEvent.click(button);
  await expect(canvas.getByRole("dialog", { name: "Stop claude-lens?" })).toBeVisible();
  await expect(canvas.getByRole("button", { name: "Keep running" })).toHaveFocus();
  await userEvent.click(canvas.getByRole("button", { name: "Keep running" }));
  await expect(canvas.queryByRole("dialog")).toBeNull();
  await expect(button).toHaveFocus();
  await expect(api.stops.asked).toHaveLength(0);

  await userEvent.click(button);
  // Two presses before the page shows anything of the first one, which no simulated user is quick enough for.
  const stop: HTMLElement = canvas.getByRole("button", { name: "Stop" });
  stop.click();
  stop.click();
  await waitFor((): Promise<void> => expect(api.stops.inFlight).toBeGreaterThan(0));
  await expect(live.connection).toBe("open");
  api.stops.answer({ stopping: true });

  await waitFor((): Promise<void> => expect(live.connection).toBe("stopped"));
  await expect(api.stops.asked).toHaveLength(1);
  await expect(canvas.queryByRole("dialog")).toBeNull();
}

async function pressTooLong({ canvas, mount }: StoryContext<StopButtonProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<StopButton server={heldAnswers(api)} live={new LiveUpdatesInMemory()} />);
  canvas.getByRole("button", { name: "Stop claude-lens" }).focus();

  for (const keys of ["{Enter>2/}", "[Space][Space]"]) {
    await userEvent.keyboard(keys);
    await expect(canvas.queryByRole("dialog")).toBeNull();
  }

  await expect(api.stops.asked).toHaveLength(0);
}

async function askAgainWhileWaiting({ canvas, mount }: StoryContext<StopButtonProps>): Promise<void> {
  const api = new ApiInMemory();
  await mount(<StopButton server={heldAnswers(api)} live={new LiveUpdatesInMemory()} />);

  for (const name of ["Stop claude-lens", "Stop", "Keep running", "Stop claude-lens", "Stop"]) {
    await userEvent.click(canvas.getByRole("button", { name }));
  }
  await expect(api.stops.asked).toHaveLength(1);
  api.stops.fail(new UnexpectedAnswerError(500));

  await waitFor((): Promise<void> => expect(canvas.getByRole("alert")).toHaveTextContent("could not be stopped"));
}

async function expectReasons({ canvas, mount }: StoryContext<StopButtonProps>): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  await mount(<StopButton server={heldAnswers(api)} live={live} />);
  await userEvent.click(canvas.getByRole("button", { name: "Stop claude-lens" }));

  await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
  api.stops.fail(new UnexpectedAnswerError(500));
  await waitFor((): Promise<void> => expect(canvas.getByRole("alert")).toHaveTextContent("could not be stopped"));
  await userEvent.click(canvas.getByRole("button", { name: "Keep running" }));
  await userEvent.click(canvas.getByRole("button", { name: "Stop claude-lens" }));
  await waitFor((): Promise<void> => expect(canvas.getByRole("alert")).toBeEmptyDOMElement());
  await userEvent.click(canvas.getByRole("button", { name: "Stop" }));
  api.stops.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));

  await waitFor((): Promise<void> => expect(canvas.getByRole("alert")).toHaveTextContent("may have stopped already"));
  await expect(canvas.getByRole("dialog")).toBeVisible();
  await expect(live.connection).toBe("open");
}
