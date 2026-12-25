// Holds what every story depends on in the configuration of Storybook and of the component tests, and what no story
// would miss.

import { basename } from "node:path";
import { expect, test, vi } from "vitest";

import project from "./package.json" with { type: "json" };
import main from "./packages/web/.storybook/main.ts";
import preview from "./packages/web/.storybook/preview.ts";
import componentTests from "./vitest.component.config.mjs";

// The addon loads the whole of Storybook as soon as the configuration names it.
vi.mock("@storybook/addon-vitest/vitest-plugin", () => ({ storybookTest: () => [] }));

test("a run of the stories reports nothing to Storybook's makers", () => {
  expect(main.core.disableTelemetry).toBe(true);
});

test("Storybook's interface asks for no newer version and is reached from this machine only", () => {
  // The whole text, because a second --host or its short form -h would win over the first.
  expect(project.scripts.storybook).toBe(
    "storybook dev --config-dir packages/web/.storybook --host 127.0.0.1 --port 6006 --no-version-updates",
  );
});

test("every file that is named as a story is run", () => {
  expect(main.stories).toEqual(["../src/**/*.stories.tsx"]);
});

test("a problem that the accessibility check finds fails the story", () => {
  expect(main.addons).toContain("@storybook/addon-a11y");
  // Nothing beside these, because other settings turn the whole check or one of its rules off. axe leaves the rule on the
  // least size of what is pressed out unless it is turned on.
  expect(preview.parameters.a11y).toEqual({
    test: "error",
    config: { rules: [{ id: "target-size", enabled: true }] },
  });
});

test("every story runs after the warm-up and is held to what it loads and to its window", () => {
  const [{ test: settings }] = componentTests.test.projects;

  expect(settings.setupFiles.map((file) => basename(file))).toEqual([
    "warm-up.ts",
    "late-packages.ts",
    "both-widths.ts",
  ]);
});

test("every story runs twice on one page, and no failure is given a second chance", () => {
  const [{ test: settings }] = componentTests.test.projects;

  expect(componentTests.test.projects).toHaveLength(1);
  expect(settings.repeats).toBe(1);
  expect(settings).not.toHaveProperty("retry");
  // The project takes over what stands here.
  expect(componentTests.test).not.toHaveProperty("retry");
});
