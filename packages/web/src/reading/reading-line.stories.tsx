import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { NoAnswerError, READING_STATE_KEY, ServerAnswers } from "../api";
import { ApiInMemory } from "../api/api-in-memory.test-helper";
import { aFailure, aReading } from "../api/reading-state.test-helper";
import { heldAnswers } from "../api/server-answers.test-helper";
import { LiveUpdatesInMemory } from "../live/live-updates-in-memory.test-helper";
import { ReadingLine, ReadingLineProps } from "./reading-line";
import { ReadingState } from "@claude-lens/contract";

const STATES: [string, ReadingState][] = [
  ["Reading transcripts", aReading({ activity: "reading" })],
  ["Reading paused", aReading({ activity: "paused", pausedBy: aFailure(), transcriptsFolder: "missing" })],
  ["Reading stopped", aReading({ activity: "stopped" })],
  ["No transcripts folder", aReading({ transcriptsFolder: "missing" })],
  ["Transcripts up to date", aReading()],
];

/** The line always says something: each state of the reading, also that it is up to date, and that it is not known. */
export const EveryState: StoryObj<typeof ReadingLine> = { play: expectEveryState };

export default { component: ReadingLine } satisfies Meta<typeof ReadingLine>;

async function expectEveryState({ canvas, canvasElement, mount }: StoryContext<ReadingLineProps>): Promise<void> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  const live = new LiveUpdatesInMemory();
  await mount(<ReadingLine server={server} live={live} />);
  await expect(canvasElement).toHaveTextContent(/^Reading not known$/);

  for (const [text, state] of STATES) {
    api.readings.answer(state);
    const line: HTMLElement = await canvas.findByText(text);
    await expect(line).toBeVisible();
    await expect(isDotFilled(line)).toBe(text === "Transcripts up to date");
    server.gate.askAgain(READING_STATE_KEY);
    await waitFor((): Promise<void> => expect(api.readings.inFlight).toBe(1));
  }
  live.become("lost");
  await expect(await canvas.findByText("Reading not known")).toBeVisible();
  live.become("open");
  await expect(await canvas.findByText("Transcripts up to date")).toBeVisible();
  api.readings.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));

  await expect(await canvas.findByText("Reading not known")).toBeVisible();
}

function isDotFilled(line: HTMLElement): boolean {
  const { backgroundColor, borderTopColor }: CSSStyleDeclaration = getComputedStyle(line, "::before");

  return backgroundColor === borderTopColor;
}
