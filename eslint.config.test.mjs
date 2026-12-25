// Tests that the linter of the project applies the rules that it takes from elsewhere. Their own tests run them in a
// linter of their own, so they would not notice a rule that is missing in eslint.config.mjs.

import { ESLint } from "eslint";
import { expect, test } from "vitest";

import { onlyTypes } from "./eslint.contract.mjs";
import { networkRules } from "./eslint.network.mjs";
import { everyStoryIsATest } from "./eslint.stories.mjs";

// The linter looks up its configuration itself, as npm run lint does, so that a second configuration which takes the
// place of the real one is noticed. It does so here and not in a test or a hook, because these have a time limit that a
// busy machine can exceed.
const linter = new ESLint({ cwd: import.meta.dirname });
const story = await linter.calculateConfigForFile("packages/web/src/frame/footer.stories.tsx");
const component = await linter.calculateConfigForFile("packages/web/src/frame/frame.tsx");
const server = await linter.calculateConfigForFile("packages/server/src/live/event-hub.ts");
const command = await linter.calculateConfigForFile("packages/cli/src/main.ts");
const contract = await linter.calculateConfigForFile("packages/contract/src/index.ts");
const contractHelper = await linter.calculateConfigForFile("packages/contract/src/session.test-helper.ts");

test("a story is held to being a whole test", () => {
  expect(story.rules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...everyStoryIsATest]));
});

test("the web app is held to the rules of React's hooks", () => {
  expect(component.rules["react-hooks/rules-of-hooks"]).toEqual([2]);
});

test("the web app reaches the server only through its adapters", () => {
  expect(component.rules["no-restricted-globals"]).toEqual([
    2,
    ...networkRules.rules["no-restricted-globals"].slice(1),
  ]);
});

test.each([
  ["server", server],
  ["command line", command],
])("the %s writes nothing to the console", (_, { rules }) => {
  expect(rules["no-console"]?.[0]).toBe(2);
});

test.each([
  ["code", contract],
  ["test helpers", contractHelper],
])("the %s of the contract may hold only types", (_, { rules }) => {
  expect(rules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...onlyTypes]));
});
