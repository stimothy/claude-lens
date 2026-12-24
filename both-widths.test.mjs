// Holds that every story is held to its window. A story that does not fit cannot stand among the stories, because it would
// fail. This test therefore calls the hooks of the setup file itself, as Vitest does before and after each run of a story.

import { expect, test, vi } from "vitest";

import { findWhatDoesNotFit } from "./packages/web/.storybook/window-fit.ts";

const hooks = vi.hoisted(() => ({}));
vi.mock("vitest", async (importOriginal) => ({
  ...(await importOriginal()),
  beforeEach: (hook) => (hooks.beforeRun = hook),
  afterEach: (hook) => (hooks.afterRun = hook),
}));
// It refuses to be loaded outside a browser.
vi.mock("vitest/browser", () => ({ page: {} }));
// It needs the page of a browser. The stories in window-fit.stories.tsx test it there.
vi.mock("./packages/web/.storybook/window-fit.ts", () => ({ findWhatDoesNotFit: vi.fn(() => []) }));

// Loaded here and not above, because the imports are sorted and this one needs the hooks to be replaced first.
await import("./packages/web/.storybook/both-widths.ts");

test.each([
  { repeatCount: 0, width: 1200 },
  { repeatCount: 1, width: 320 },
])("a run with the repeat count $repeatCount passes only in a window $width pixels wide", ({ repeatCount, width }) => {
  startRun({ repeatCount });

  expect(endRunInWindow(width)).not.toThrow();
  expect(endRunInWindow(width - 1)).toThrow("The window does not have the width of this run");
});

test("a run in which something does not fit fails", () => {
  startRun({ repeatCount: 1 });
  findWhatDoesNotFit.mockReturnValueOnce(["<p> reaches past the right edge of the window"]);

  expect(endRunInWindow(320)).toThrow("Something does not fit into the window");
});

test("an error names the width of the window in the run that it belongs to", () => {
  const errors = [{ message: "from the first run" }];
  const nameWidth = startRun({ repeatCount: 1, errors });
  errors.push({ message: "from the second run" });

  nameWidth();

  expect(errors.map(({ message }) => message)).toEqual([
    "from the first run",
    "In a window 320 pixels wide: from the second run",
  ]);
});

// Gives back what the setup file has Vitest call when the run is over.
function startRun(result) {
  const onTestFinished = vi.fn();
  hooks.beforeRun({ task: { result }, onTestFinished });

  return onTestFinished.mock.calls[0][0];
}

function endRunInWindow(innerWidth) {
  return () => {
    vi.stubGlobal("window", { innerWidth });
    hooks.afterRun();
  };
}
