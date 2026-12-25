import { ESLint, Linter } from "eslint";
import typescript from "typescript-eslint";
import { expect, test } from "vitest";

import { flowHelperSyntax, flowImportRules, flowSyntax, flowTestSyntax } from "./eslint.end-to-end.mjs";

const FLOW = "end-to-end/session-on-screen.end-to-end.test.ts";
const HELPER = "end-to-end/open-streams.test-helper.ts";

const imports = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    { files: ["**/*.{ts,tsx,mjs}"], languageOptions: { parser: typescript.parser } },
    ...flowImportRules,
  ],
});

// The first run loads the parser and prepares the rules. It happens here and not in a test, because a test has a time
// limit that a busy machine can exceed.
await refusedImports(FLOW, "const answer = 7;");

test.each([
  'test.skip("a flow", run);',
  'test["skip"]("a flow", run);',
  "test[`skip`]();",
  'test.only("a flow", run);',
  'test.fixme("a flow", run);',
  "test.fail();",
  "test.slow();",
  'test.describe.fixme("flows", run);',
  "test.describe.configure({ retries: 2 });",
  'test.describe.configure({ "retries": 2 });',
  "testInfo.skip();",
  "const { skip } = testInfo;",
  "const { skip: later } = test;",
])("a flow may not leave itself out or run again with: %s", (code) => {
  const messages = refusedSyntax(flowSyntax, code);

  expect(messages).toContainEqual(expect.stringContaining("Let every flow run once"));
});

test.each([
  "await page.waitForTimeout(1000);",
  "test.setTimeout(1000);",
  "testInfo.setTimeout(1000);",
  "page.setDefaultTimeout(1000);",
  "page.setDefaultNavigationTimeout(1000);",
  "await expect(page).toHaveURL(address, { timeout: 1000 });",
  "await expect(page).toHaveURL(address, { 'timeout': 1000 });",
  "expect.configure({ timeout: 1000 });",
  "test.use({ actionTimeout: 1000 });",
  "test.use({ navigationTimeout: 1000 });",
  "setTimeout(run, 1000);",
  "setInterval(run, 1000);",
  "const wait = setTimeout;",
  "AbortSignal.timeout(1000);",
])("a flow may not have a limit or a pause of its own with: %s", (code) => {
  const messages = refusedSyntax(flowSyntax, code);

  expect(messages).toContainEqual(expect.stringContaining("every limit stands in playwright.config.mjs"));
});

test.each([
  'import { test } from "@playwright/test";',
  'import { test as check } from "@playwright/test";',
  'import check from "@playwright/test";',
  'import * as playwright from "@playwright/test";',
])("a flow may not take the test of Playwright with: %s", (code) => {
  const messages = refusedSyntax(flowSyntax, code);

  expect(messages).toEqual([expect.stringContaining("Take test from whole-flow.test-helper.ts")]);
});

test("a flow may hold a test of the project with its steps and waits", () => {
  const messages = refusedSyntax(
    flowSyntax,
    `import { expect } from "@playwright/test";
     import { test } from "./whole-flow.test-helper";
     test("a flow", async ({ page }) => {
       await test.step("the page opens", async () => { await expect(page).toHaveURL("/"); });
     });`,
  );

  expect(messages).toEqual([]);
});

test.each([
  ["another file", 'import { test } from "@playwright/test";', flowHelperSyntax],
  ["another file", 'import { test as check } from "./whole-flow.test-helper";', flowHelperSyntax],
  ["another file", 'import check from "@playwright/test";', flowHelperSyntax],
  ["another file", 'import * as playwright from "@playwright/test";', flowHelperSyntax],
  ["another file", 'export { test } from "@playwright/test";', flowHelperSyntax],
  ["the file that makes the test", 'test("a flow", run);', flowTestSyntax],
  ["the file that makes the test", 'base("a flow", run);', flowTestSyntax],
])("%s may hold no flow, with: %s", (_, code, selectors) => {
  const messages = refusedSyntax(selectors, code);

  expect(messages).toEqual([expect.stringContaining("Name the file of a flow <flow>.end-to-end.test.ts")]);
});

test.each([
  ["another file", flowHelperSyntax],
  ["the file that makes the test", flowTestSyntax],
])("%s is held to the limits too, and to leaving nothing out", (_, selectors) => {
  const messages = refusedSyntax(selectors, "page.waitForTimeout(1000); test.skip();");

  expect(messages).toHaveLength(2);
});

test("the test of the project may be made from that of Playwright", () => {
  const messages = refusedSyntax(
    flowTestSyntax,
    'import { test as base } from "@playwright/test"; export const test = base.extend({});',
  );

  expect(messages).toEqual([]);
});

test.each([
  [FLOW, 'import { SessionService } from "../packages/server/src/sessions";'],
  [FLOW, 'import type { SessionSummary } from "@claude-lens/contract";'],
  [FLOW, 'type Summary = import("@claude-lens/contract").SessionSummary;'],
  [FLOW, 'const server = await import("@claude-lens/server");'],
  [FLOW, "const server = await import(`@claude-lens/server`);"],
  [FLOW, 'export * from "@claude-lens/contract";'],
  [FLOW, 'export { startServer } from "@claude-lens/server";'],
  [FLOW, 'import { test } from "vitest";'],
  [FLOW, 'import { test } from "node:test";'],
  [FLOW, 'import { setTimeout as wait } from "node:timers/promises";'],
  [FLOW, 'import { chromium } from "playwright";'],
  [FLOW, 'import { test } from "playwright/test";'],
  [FLOW, 'import { test } from "./../end-to-end.test.mjs";'],
  [HELPER, 'import { DatabaseSync } from "./../packages/server/src/database";'],
])("%s may not hold: %s", async (file, code) => {
  const refusals = await refusedImports(file, code);

  expect(refusals).toEqual(["whole-flow/own-imports"]);
});

test.each([
  ["packages/web/src/main.tsx", 'import { expect } from "@playwright/test";'],
  ["packages/server/src/start-server.test.ts", 'import { test } from "playwright/test";'],
  ["packages/server/src/start-server.ts", 'const { test } = await import("@playwright/test");'],
  ["packages/web/src/frame/frame.stories.tsx", 'export { test } from "@playwright/test";'],
  ["packages/web/.storybook/preview.ts", 'import type { Page } from "@playwright/test";'],
  ["build.test.mjs", 'import { test } from "@playwright/test";'],
  ["build.mjs", "import(`playwright/test`);"],
])("%s may not hold the runner of the flows: %s", async (file, code) => {
  const refusals = await refusedImports(file, code);

  expect(refusals).toEqual(["whole-flow/runner-stays-here"]);
});

test.each([
  [FLOW, 'import { expect } from "@playwright/test"; import { join } from "node:path";'],
  [FLOW, 'import { test } from "./whole-flow.test-helper";'],
  ["playwright.config.mjs", 'import { defineConfig } from "@playwright/test";'],
  ["vitest.component.config.mjs", 'import { playwright } from "@vitest/browser-playwright";'],
])("%s may hold: %s", async (file, code) => {
  const refusals = await refusedImports(file, code);

  expect(refusals).toEqual([]);
});

function refusedSyntax(selectors, code) {
  return new Linter()
    .verify(code, {
      languageOptions: { parser: typescript.parser },
      rules: { "no-restricted-syntax": ["error", ...selectors] },
    })
    .map(({ message }) => message);
}

async function refusedImports(file, code) {
  const [{ messages }] = await imports.lintText(code, { filePath: file });

  return messages.map(({ ruleId }) => ruleId);
}
