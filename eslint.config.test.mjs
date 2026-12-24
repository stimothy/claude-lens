// Tests that the linter of the project applies the rules that it takes from elsewhere. Their own tests run them in a
// linter of their own, so they would not notice a rule that is missing in eslint.config.mjs.

import { ESLint } from "eslint";
import { expect, test } from "vitest";

import { everyStoryIsATest } from "./eslint.stories.mjs";

// The linter looks up its configuration itself, as npm run lint does, so that a second configuration which takes the
// place of the real one is noticed. It does so here and not in a test or a hook, because these have a time limit that a
// busy machine can exceed.
const linter = new ESLint({ cwd: import.meta.dirname });
const story = await linter.calculateConfigForFile("packages/web/src/frame/footer.stories.tsx");
const component = await linter.calculateConfigForFile("packages/web/src/frame/frame.tsx");

test("a story is held to being a whole test", () => {
  expect(story.rules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...everyStoryIsATest]));
});

test("the web app is held to the rules of React's hooks", () => {
  expect(component.rules["react-hooks/rules-of-hooks"]).toEqual([2]);
});
