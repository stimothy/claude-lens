// Holds what every story depends on in the configuration of Storybook and of the component tests, and what no story
// would miss.

import { expect, test, vi } from "vitest";

import main from "./packages/web/.storybook/main.ts";
import preview from "./packages/web/.storybook/preview.ts";
import componentTests from "./vitest.component.config.mjs";

// The addon loads the whole of Storybook as soon as the configuration names it.
vi.mock("@storybook/addon-vitest/vitest-plugin", () => ({ storybookTest: () => [] }));

test("a run of the stories reports nothing to Storybook's makers", () => {
  expect(main.core.disableTelemetry).toBe(true);
});

test("every file that is named as a story is run", () => {
  expect(main.stories).toEqual(["../src/**/*.stories.tsx"]);
});

test("a problem that the accessibility check finds fails the story", () => {
  expect(main.addons).toContain("@storybook/addon-a11y");
  // Nothing beside it, because other settings turn the whole check or one of its rules off.
  expect(preview.parameters.a11y).toEqual({ test: "error" });
});

test("every story runs twice on one page, and no failure is given a second chance", () => {
  const [{ test: settings }] = componentTests.test.projects;

  expect(componentTests.test.projects).toHaveLength(1);
  expect(settings.repeats).toBe(1);
  expect(settings).not.toHaveProperty("retry");
  // The project takes over what stands here.
  expect(componentTests.test).not.toHaveProperty("retry");
});
