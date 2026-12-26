// The component tests load this file before the stories. It gives the two runs of every story a wide and a narrow window,
// draws them in a wide font and fails a run in which something does not fit. docs/design/0018-stories-and-component-tests.md explains it.

import { afterEach, beforeEach, expect, TestContext } from "vitest";
import { page } from "vitest/browser";

import { findWhatDoesNotFit } from "./window-fit";
import { NARROW_WINDOW, onStartOfStory, WIDE_WINDOW } from "./window-width";
import "./wide-font.css";

const WINDOW_HEIGHT = 900;

let widthOfRun: number = WIDE_WINDOW;

// Storybook gives the window a width of its own when a test starts, so the width of the run has to be set after that.
onStartOfStory((): Promise<void> => page.viewport(widthOfRun, WINDOW_HEIGHT));

beforeEach(({ task, onTestFinished }: TestContext): void => {
  const width: number = task.result?.repeatCount === 0 ? WIDE_WINDOW : NARROW_WINDOW;
  const earlierErrors: number = task.result?.errors?.length ?? 0;
  widthOfRun = width;

  onTestFinished((): void => {
    for (const error of task.result?.errors?.slice(earlierErrors) ?? []) {
      error.message = `In a window ${width} pixels wide: ${error.message}`;
    }
  });
});

afterEach((): void => {
  expect(window.innerWidth, "The window does not have the width of this run").toBe(widthOfRun);
  expect(findWhatDoesNotFit(), "Something does not fit into the window").toEqual([]);
});
