// Holds what every story depends on in Storybook's configuration, and what no story would miss.

import { expect, test } from "vitest";

import main from "./packages/web/.storybook/main.ts";
import preview from "./packages/web/.storybook/preview.ts";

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
