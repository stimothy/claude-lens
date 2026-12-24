import { Linter } from "eslint";
import typescript from "typescript-eslint";
import { expect, test } from "vitest";

import { everyStoryIsATest } from "./eslint.stories.mjs";

// The first run loads the parser and prepares the rules. It happens here and not in a test, because a test has a time
// limit that a busy machine can exceed.
messagesOf("export const Default = {};");

test.each([
  'export const Default = { tags: ["!test"] };',
  "export default { tags: [`!test`] };",
  "export const Default = { parameters: { a11y: { test: 'off' } } };",
  'export const Default = { parameters: { "a11y": { disable: true } } };',
  'export const Default = { globals: { ["a11y"]: { manual: true } } };',
  "export const Default = { parameters: { [`a11y`]: {} } };",
  "Default.parameters = { ...shared }; Default.parameters.a11y = {};",
  "export default { excludeStories: /Broken/ };",
  'export default { includeStories: ["Default"] };',
])("a story may not hold: %s", (code) => {
  const messages = messagesOf(code);

  expect(messages).toEqual([expect.stringContaining("Every story is a test")]);
});

test("a story may hold other tags, parameters and accessible names", () => {
  const messages = messagesOf('export const Default = { tags: ["!dev", "test"], parameters: { layout: "centered" } };');

  expect(messages).toEqual([]);
});

function messagesOf(code) {
  return new Linter()
    .verify(code, {
      languageOptions: { parser: typescript.parser },
      rules: { "no-restricted-syntax": ["error", ...everyStoryIsATest] },
    })
    .map(({ message }) => message);
}
