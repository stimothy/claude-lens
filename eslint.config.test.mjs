// Tests that the linter of the project applies the rules that it takes from elsewhere. Their own tests run them in a
// linter of their own, so they would not notice a rule that is missing in eslint.config.mjs.

import { ESLint } from "eslint";
import { expect, test } from "vitest";

import { everyStoryIsATest } from "./eslint.stories.mjs";

const linter = new ESLint({ cwd: import.meta.dirname });

test("a story is held to being a whole test", async () => {
  const { rules } = await linter.calculateConfigForFile("packages/web/src/frame/footer.stories.tsx");

  expect(rules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...everyStoryIsATest]));
});

test("the web app is held to the rules of React's hooks", async () => {
  const { rules } = await linter.calculateConfigForFile("packages/web/src/frame/frame.tsx");

  expect(rules["react-hooks/rules-of-hooks"]).toEqual([2]);
});
