// Holds the two lines of Storybook's configuration that every story depends on and that no story would miss.

import { expect, test } from "vitest";

import main from "./packages/web/.storybook/main.ts";
import preview from "./packages/web/.storybook/preview.ts";

test("a run of the stories reports nothing to Storybook's makers", () => {
  expect(main.core.disableTelemetry).toBe(true);
});

test("a problem that the accessibility check finds fails the story", () => {
  expect(preview.parameters.a11y.test).toBe("error");
});
