// Tests that the linter of the project applies the rules that it takes from elsewhere. Their own tests run them in a
// linter of their own, so they would not notice a rule that is missing in eslint.config.mjs.

import { ESLint } from "eslint";
import { expect, test } from "vitest";

import { onlyTypes } from "./eslint.contract.mjs";
import { flowHelperSyntax, flowSyntax, flowTestSyntax } from "./eslint.end-to-end.mjs";
import { networkRules } from "./eslint.network.mjs";
import { everyStoryIsATest } from "./eslint.stories.mjs";

const NEW_SYNTAX = ["await 1;", "f?.();", "f(1 ?? 2);", "x ||= 1;", "class A { b = 1; }"];
const NEW_IMPORTS = ['import "node:console";', 'import "./run-build.mjs";'];

// The linter looks up its configuration itself, as npm run lint does, so that a second configuration which takes the
// place of the real one is noticed. It does so here and not in a test or a hook, because these have a time limit that a
// busy machine can exceed.
const linter = new ESLint({ cwd: import.meta.dirname });
const story = await linter.calculateConfigForFile("packages/web/src/frame/footer.stories.tsx");
const component = await linter.calculateConfigForFile("packages/web/src/frame/frame.tsx");
const server = await linter.calculateConfigForFile("packages/server/src/live/event-hub.ts");
const command = await linter.calculateConfigForFile("packages/cli/src/main.ts");
const beforeTheCheck = Object.fromEntries(
  await Promise.all(["claude-lens", "node-version", "run-build"].map(async (name) => [name, await problemsIn(name)])),
);
const contract = await linter.calculateConfigForFile("packages/contract/src/index.ts");
const contractHelper = await linter.calculateConfigForFile("packages/contract/src/session.test-helper.ts");
const [flow, flowHelper, flowTest, configurationOfFlows, builder] = await Promise.all(
  [
    "end-to-end/session-on-screen.end-to-end.test.ts",
    "end-to-end/open-streams.test-helper.ts",
    "end-to-end/whole-flow.test-helper.ts",
    "playwright.config.mjs",
    "build.mjs",
  ].map((file) => linter.calculateConfigForFile(file)),
);
const [flowInJavaScript] = await linter.lintText("const answer = 7;", {
  filePath: "end-to-end/flow.end-to-end.test.mjs",
});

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
  expect(component.rules["web-app/no-storage-event"]).toEqual([2]);
});

test.each([
  ["server", server],
  ["command line", command],
])("the %s writes nothing to the console", (_, { rules }) => {
  expect(rules["no-console"]?.[0]).toBe(2);
});

// An old Node.js stops at the first of these that it does not know, and then says nothing of the version that is needed.
test.each(["claude-lens", "node-version"])("%s.mjs of the launcher is written for an old Node.js", (name) => {
  const { newSyntax, newImports } = beforeTheCheck[name];

  expect(newSyntax).toEqual(Object.fromEntries(NEW_SYNTAX.map((code) => [code, true])));
  expect(newImports).toEqual(Object.fromEntries(NEW_IMPORTS.map((code) => [code, true])));
});

test("the launcher may use everything once it has checked the version", () => {
  const { newSyntax, newImports } = beforeTheCheck["run-build"];

  expect(Object.values(newSyntax)).not.toContain(true);
  expect(Object.values(newImports)).not.toContain(true);
});

test.each([
  ["code", contract],
  ["test helpers", contractHelper],
])("the %s of the contract may hold only types", (_, { rules }) => {
  expect(rules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...onlyTypes]));
});

test.each([
  ["a flow", flow, flowSyntax],
  ["a helper of the flows", flowHelper, flowHelperSyntax],
  ["the file that makes the test of the flows", flowTest, flowTestSyntax],
])("%s is held to the rules for its kind of file, and to where it may import from", (_, { rules }, selectors) => {
  expect(rules["no-restricted-syntax"]).toEqual(expect.arrayContaining([2, ...selectors]));
  expect(rules["whole-flow/own-imports"]).toEqual([2]);
});

test("the tests of the flows hold no JavaScript, which would never run", () => {
  expect(flowInJavaScript.messages).toContainEqual(
    expect.objectContaining({ message: expect.stringContaining("Name this file .ts or .tsx") }),
  );
});

test("only the configuration of the flows may import their runner", () => {
  expect(configurationOfFlows.rules["whole-flow/runner-stays-here"]).toBeUndefined();
  expect(component.rules["whole-flow/runner-stays-here"]).toEqual([2]);
  expect(builder.rules["whole-flow/runner-stays-here"]).toEqual([2]);
});

/** Tells of each line of code whether the linter refuses it in this file of the launcher for being too new. */
async function problemsIn(name) {
  const refuses = async (code) => {
    const [{ messages }] = await linter.lintText(code, { filePath: `packages/cli/bin/${name}.mjs` });

    return messages.some(({ fatal, message }) => fatal || message.includes("an old Node.js"));
  };
  const [newSyntax, newImports] = await Promise.all(
    [NEW_SYNTAX, NEW_IMPORTS].map(async (lines) =>
      Object.fromEntries(await Promise.all(lines.map(async (code) => [code, await refuses(code)]))),
    ),
  );

  return { newSyntax, newImports };
}
