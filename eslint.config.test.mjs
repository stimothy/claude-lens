// Tests that the linter of the project applies the rules that it takes from elsewhere. Their own tests run them in a
// linter of their own, so they would not notice a rule that is missing in eslint.config.mjs.

import { ESLint } from "eslint";
import { beforeAll, expect, test } from "vitest";

import configuration from "./eslint.config.mjs";
import { everyStoryIsATest } from "./eslint.stories.mjs";

let storyRules;
let componentRules;

beforeAll(async () => {
  const linter = new ESLint({ cwd: import.meta.dirname, overrideConfigFile: true, overrideConfig: configuration });
  storyRules = (await linter.calculateConfigForFile("packages/web/src/frame/footer.stories.tsx")).rules;
  componentRules = (await linter.calculateConfigForFile("packages/web/src/frame/frame.tsx")).rules;
});

test("a story is held to being a whole test", () => {
  expect(storyRules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...everyStoryIsATest]));
});

test("the web app is held to the rules of React's hooks", () => {
  expect(componentRules["react-hooks/rules-of-hooks"]).toEqual([2]);
});
