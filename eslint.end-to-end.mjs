// Holds the tests of the whole flow to running once, whole and within the limits of their configuration, and keeps them
// and the rest of the project apart, as docs/design/0004-workspace-and-checks.md describes.

const EVERY_FLOW_RUNS =
  "Let every flow run once, whole and to a pass: change the code or the flow instead of leaving it out, expecting it to fail or running it again.";
const LIMITS_STAND_IN_THE_CONFIGURATION =
  "Wait for something that shows, without a limit or a pause of your own: every limit stands in playwright.config.mjs.";
const TAKE_THE_TEST_OF_THE_PROJECT =
  "Take test from whole-flow.test-helper.ts, because that of Playwright ends no server and watches no page.";
const NAME_THE_FLOW = "Name the file of a flow <flow>.end-to-end.test.ts, or it never runs.";

const LEAVES_OUT = "/^(fail|fixme|only|retries|skip|slow)$/";
const LIMITS =
  "/^(actionTimeout|navigationTimeout|setDefaultNavigationTimeout|setDefaultTimeout|setInterval|setTimeout|timeout|waitForTimeout)$/";

const RUNNER = /^(@playwright|playwright)\/test$/;
// An import from a folder above, also after a detour, leads out of the folder of these tests. The modules of timers and the
// test runner of Node.js would lead around the other rules.
const MAY_BE_IMPORTED = /^(@playwright\/test|node:(?!test\b|timers\b).+|\.\/(?!.*\.\.).+)$/;

// A name can stand by itself, as in test.skip and in { skip } = testInfo, or as a text, as in test["skip"].
const named = (names) => [
  `Identifier[name=${names}]`,
  ...["MemberExpression > .property", "Property > .key"].flatMap((place) => [
    `${place}[value=${names}]`,
    `${place}[quasis.0.value.cooked=${names}]`,
  ]),
];

const everyFlowRunsWhole = [
  { selector: named(LEAVES_OUT).join(", "), message: EVERY_FLOW_RUNS },
  { selector: named(LIMITS).join(", "), message: LIMITS_STAND_IN_THE_CONFIGURATION },
];

const FROM_PLAYWRIGHT = 'ImportDeclaration[source.value="@playwright/test"]';

/** Selectors for no-restricted-syntax, for the files that hold a flow. */
export const flowSyntax = [
  ...everyFlowRunsWhole,
  {
    // What Playwright exports by default is its test too.
    selector: `${FROM_PLAYWRIGHT} > :matches(ImportSpecifier[imported.name="test"], ImportDefaultSpecifier, ImportNamespaceSpecifier)`,
    message: TAKE_THE_TEST_OF_THE_PROJECT,
  },
];

/** The same for every other file beside them. */
export const flowHelperSyntax = [
  ...everyFlowRunsWhole,
  {
    selector: `:matches(ImportSpecifier[imported.name="test"], ExportSpecifier[local.name="test"], ${FROM_PLAYWRIGHT} > :matches(ImportDefaultSpecifier, ImportNamespaceSpecifier))`,
    message: NAME_THE_FLOW,
  },
];

/** The same for the one file that makes the test of the project from that of Playwright. */
export const flowTestSyntax = [
  ...everyFlowRunsWhole,
  { selector: "CallExpression[callee.name=/^(base|test)$/]", message: NAME_THE_FLOW },
];

/** Makes a rule that refuses the sources of an import that are not allowed, however the import is written. */
function importRule(isAllowed, message) {
  return {
    meta: { type: "problem", schema: [], messages: { refused: message } },
    create(context) {
      const check = ({ source }) => {
        const name = source?.value ?? source?.quasis?.[0].value.cooked;
        if (name !== undefined && !isAllowed(name)) {
          context.report({ node: source, messageId: "refused" });
        }
      };

      return {
        ExportAllDeclaration: check,
        ExportNamedDeclaration: check,
        ImportDeclaration: check,
        ImportExpression: check,
        TSImportType: check,
      };
    },
  };
}

const plugins = {
  "whole-flow": {
    rules: {
      "own-imports": importRule(
        (name) => MAY_BE_IMPORTED.test(name),
        "A test of the whole flow imports only @playwright/test, Node.js and the files beside it, because it runs what was built as a person does.",
      ),
      "runner-stays-here": importRule(
        (name) => !RUNNER.test(name),
        "Only the tests of the whole flow, in end-to-end/, use the test runner of Playwright.",
      ),
    },
  },
};

/** What the tests of the whole flow may import, and who else may import their test runner. */
export const flowImportRules = [
  {
    files: ["end-to-end/**/*.{ts,tsx}"],
    plugins,
    rules: { "whole-flow/own-imports": "error" },
  },
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    ignores: ["end-to-end/**", "playwright.config.mjs"],
    plugins,
    rules: { "whole-flow/runner-stays-here": "error" },
  },
];
