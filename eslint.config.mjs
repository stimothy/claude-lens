import javascript from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import jsdoc from "eslint-plugin-jsdoc";
import perfectionist from "eslint-plugin-perfectionist";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import typescript from "typescript-eslint";

import { boundaryRules, boundarySettings } from "./eslint.boundaries.mjs";
import { onlyTypes } from "./eslint.contract.mjs";
import { flowHelperSyntax, flowImportRules, flowSyntax, flowTestSyntax } from "./eslint.end-to-end.mjs";
import { networkRules, storageEventRules } from "./eslint.network.mjs";
import { everyStoryIsATest } from "./eslint.stories.mjs";
import { transactionRules } from "./eslint.transactions.mjs";

// What each group of rules is for is explained in docs/design/0004-workspace-and-checks.md.

const TYPESCRIPT_FILES = ["**/*.{ts,tsx}"];

// A comment with one of these can take the code after it out of the coverage count, or out of the formatter's check. The
// coverage tools are refused by name, because they accept any spacing in such a comment and the rule compares fixed text.
const TURNS_A_CHECK_OFF = ["v8", "c8", "istanbul", "node:coverage", "prettier-ignore"];

const TEST_FUNCTION = "/^(describe|it|suite|test)$/";
// The words that leave a test out, always or on a condition, that turn its result around, or that run it again.
const WEAKENS_A_TEST = "/^(fails|only|retry|runIf|skip|skipIf|todo)$/";
const EVERY_TEST_RUNS =
  "Let every test run once and pass: change the code or the test instead of leaving the test out, expecting it to fail or running it again.";

// Where the name of the test function stands in what is called, from test(...) to test.concurrent.each(...)(...) and to
// test.each with a table in backticks.
const calledOnATest = [
  "callee.name",
  "callee.object.name",
  "callee.object.object.name",
  "callee.callee.name",
  "callee.callee.object.name",
  "callee.callee.object.object.name",
  "callee.tag.object.name",
  "callee.tag.object.object.name",
]
  .map((path) => `[${path}=${TEST_FUNCTION}]`)
  .join(", ");

// A name can be written as skip, as "skip" or, in backticks, as `skip`.
const weakensATest = (path) =>
  `:matches([${path}.name=${WEAKENS_A_TEST}], [${path}.value=${WEAKENS_A_TEST}], [${path}.quasis.0.value.cooked=${WEAKENS_A_TEST}])`;

const everyTestRuns = [
  {
    // Covers test.skip, test["skip"] and a longer chain, such as test.concurrent.skip.
    selector: `MemberExpression:matches([object.name=${TEST_FUNCTION}], [object.object.name=${TEST_FUNCTION}], [object.callee.object.name=${TEST_FUNCTION}])${weakensATest("property")}`,
    message: EVERY_TEST_RUNS,
  },
  {
    // Covers the options of a test, such as { skip: true } and { ["skip"]: true }.
    selector: `CallExpression:matches(${calledOnATest}) > ObjectExpression.arguments > Property${weakensATest("key")}`,
    message: EVERY_TEST_RUNS,
  },
];

// The values that show their own type, so that it need not be written beside them.
const SHOWS_ITS_TYPE = [
  "Literal",
  "TemplateLiteral",
  "UnaryExpression[argument.type=Literal]",
  "NewExpression",
  "ArrowFunctionExpression",
  "FunctionExpression",
  "ClassExpression",
  "TSAsExpression",
  "TSSatisfiesExpression",
].join(", ");

const LATER_IN_A_FILE = "/^(TS(Interface|TypeAlias|Enum)|Class|Function)Declaration$/";

const explicitTypes = [
  {
    selector: `VariableDeclarator:not([id.typeAnnotation]):not(:has(> :matches(${SHOWS_ITS_TYPE}).init)):not(:matches(ForOfStatement, ForInStatement) > VariableDeclaration > VariableDeclarator)`,
    message: "Write the type of this variable, because its line does not show it.",
  },
  {
    selector: `PropertyDefinition:not([typeAnnotation]):not(:has(> :matches(${SHOWS_ITS_TYPE}).value))`,
    message: "Write the type of this property, because its line does not show it.",
  },
  {
    selector: ":function > :matches(Identifier, ObjectPattern, ArrayPattern, RestElement).params:not([typeAnnotation])",
    message: "Write the type of this parameter.",
  },
  {
    selector: ":function > AssignmentPattern.params:not([left.typeAnnotation])",
    message: "Write the type of this parameter.",
  },
  {
    selector: "CatchClause[param]:not([param.typeAnnotation])",
    message: "Write the type of the caught error, which is unknown.",
  },
];

const noSwallowedErrors = [
  {
    // ESLint's own no-empty accepts a block that holds a comment.
    selector: "CatchClause[body.body.length=0]",
    message: "Act on the error or let it pass on to the caller.",
  },
];

const constantsFirst = [
  {
    selector: `Program > :matches([type=${LATER_IN_A_FILE}], ExportNamedDeclaration[declaration.type=${LATER_IN_A_FILE}], ExportDefaultDeclaration) ~ :matches(VariableDeclaration, ExportNamedDeclaration[declaration.type=VariableDeclaration])`,
    message: "Put the constants and variables of a file above its types, classes and functions.",
  },
];

const exportedWhereDeclared = [
  {
    selector:
      ":matches(ExportNamedDeclaration[source=null][specifiers.length>0], ExportDefaultDeclaration[declaration.type=Identifier], TSExportAssignment)",
    message: "Write export where the thing is declared, so that the check of the docblocks sees that it is exported.",
  },
];

const typescriptSyntax = [
  ...everyTestRuns,
  ...explicitTypes,
  ...noSwallowedErrors,
  ...constantsFirst,
  ...exportedWhereDeclared,
];

const NAME_THE_TEST_FILE =
  "Name a test file <file>.test.ts or <file>.integration.test.ts, or it never runs, and a shared helper <name>.test-helper.ts.";
const PUT_THE_TEST_AT_THE_ROOT =
  "Name a test of the configuration <file>.test.mjs and put it at the root, or it never runs.";

const OLD_NODE_READS_THIS =
  "Move this to a file that is loaded later, because an old Node.js has to understand this one.";

// no-restricted-imports sees only import and export, so import("vitest") needs selectors of its own.
const noDynamicTestRunner = (message) => [
  { selector: "ImportExpression[source.value=/^(vitest|node:test)$/]", message },
  { selector: "ImportExpression[source.quasis.0.value.cooked=/^(vitest|node:test)$/]", message },
];

const documentedKinds = [
  "TSInterfaceDeclaration",
  "TSTypeAliasDeclaration",
  "TSEnumDeclaration",
  "TSEnumMember",
  "TSPropertySignature",
  "TSMethodSignature",
  "VariableDeclaration",
  "PropertyDefinition:not([accessibility=private])",
];

export default defineConfig([
  globalIgnores(["**/dist/", "**/coverage/", ".claude/", "scripts/.venv/"]),
  javascript.configs.recommended,
  {
    // No comment in the code turns off a check. A comment for the linter itself has no effect, and rules below refuse the
    // ones for the type checker, the coverage count and the formatter. Every exception stands in a configuration file.
    linterOptions: { noInlineConfig: true },
    plugins: { perfectionist },
    rules: {
      "no-restricted-syntax": ["error", ...everyTestRuns],
      "no-warning-comments": ["error", { location: "anywhere", terms: TURNS_A_CHECK_OFF }],
      "perfectionist/sort-imports": [
        "error",
        {
          // Packages come first and the project's own files second, each group in the order of their paths.
          groups: [["builtin", "external"], "unknown"],
          internalPattern: ["^@claude-lens/"],
        },
      ],
    },
  },
  {
    files: TYPESCRIPT_FILES,
    extends: [typescript.configs.strictTypeChecked, jsdoc.configs["flat/recommended-tsdoc-error"]],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    plugins: { boundaries },
    settings: boundarySettings,
    rules: {
      ...boundaryRules,

      "no-restricted-syntax": ["error", ...typescriptSyntax],
      "@typescript-eslint/explicit-function-return-type": [
        "error",
        {
          allowTypedFunctionExpressions: false,
          allowHigherOrderFunctions: false,
          allowDirectConstAssertionInArrowFunctions: false,
        },
      ],
      // Every property of a class stands with its other properties and not in the parameters of the constructor.
      "@typescript-eslint/parameter-properties": "error",
      // A comment that turns the type checker off weakens a check, also when it gives a reason.
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": true }],
      // A number has only one way to be written into a text, and a call that returns nothing may be the body of a
      // function that is written to return nothing, as in the conventions' example of a test that expects an error.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreVoidReturningFunctions: true }],

      "jsdoc/require-jsdoc": [
        "error",
        {
          publicOnly: { ancestorsOnly: true, esm: true, cjs: false, window: false },
          require: {
            ArrowFunctionExpression: true,
            ClassDeclaration: true,
            ClassExpression: true,
            FunctionDeclaration: true,
            FunctionExpression: true,
            MethodDefinition: true,
          },
          contexts: documentedKinds,
          checkConstructors: true,
          checkGetters: true,
          checkSetters: true,
          enableFixer: false,
        },
      ],
      "jsdoc/informative-docs": [
        "error",
        { uselessWords: ["a", "an", "i", "in", "of", "s", "the", "get", "gets", "return", "returns", "set", "sets"] },
      ],
      "jsdoc/require-description": ["error", { contexts: ["any"] }],
      "jsdoc/require-throws": "error",
      "jsdoc/tag-lines": ["error", "never", { startLines: 1 }],
      // A docblock says what the signature cannot, so it need not go through every parameter and return value.
      "jsdoc/require-param": "off",
      "jsdoc/require-returns": "off",
      "jsdoc/require-yields": "off",

      "perfectionist/sort-modules": [
        "error",
        {
          type: "unsorted",
          groups: [
            ["export-interface", "export-type", "export-enum", "interface", "type", "enum"],
            "class",
            ["export-function", "export-default-function"],
            "function",
          ],
        },
      ],
      "perfectionist/sort-classes": [
        "error",
        {
          type: "unsorted",
          groups: [
            ["static-property", "static-accessor-property"],
            "static-block",
            ["index-signature", "property", "accessor-property"],
            "constructor",
            ["public-static-method", "public-static-get-method", "public-static-set-method"],
            ["public-method", "public-get-method", "public-set-method"],
            ["protected-static-method", "protected-static-get-method", "protected-static-set-method"],
            ["protected-method", "protected-get-method", "protected-set-method"],
            ["private-static-method", "private-static-get-method", "private-static-set-method"],
            ["private-method", "private-get-method", "private-set-method"],
          ],
        },
      ],
    },
  },
  transactionRules,
  {
    // What the server and the command line write goes through what they are handed for that, which holds back whatever
    // could quote a session.
    files: ["packages/{cli,server}/src/**/*.ts"],
    rules: { "no-console": "error" },
  },
  {
    files: ["packages/*/src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "**/*.test-helper.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: "^(vitest|node:test)(/|$)", message: NAME_THE_TEST_FILE }] },
      ],
      "no-restricted-syntax": ["error", ...typescriptSyntax, ...noDynamicTestRunner(NAME_THE_TEST_FILE)],
    },
  },
  {
    files: ["packages/*/src/**/*.stories.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...typescriptSyntax,
        ...noDynamicTestRunner(NAME_THE_TEST_FILE),
        ...everyStoryIsATest,
      ],
    },
  },
  {
    files: ["packages/web/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
  networkRules,
  storageEventRules,
  flowImportRules,
  {
    files: ["end-to-end/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...typescriptSyntax, ...flowHelperSyntax] },
  },
  {
    files: ["end-to-end/**/*.end-to-end.test.ts"],
    rules: { "no-restricted-syntax": ["error", ...typescriptSyntax, ...flowSyntax] },
  },
  {
    files: ["end-to-end/whole-flow.test-helper.ts"],
    rules: { "no-restricted-syntax": ["error", ...typescriptSyntax, ...flowTestSyntax] },
  },
  {
    files: ["packages/*/src/**/*.test-helper.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          name: "vitest",
          importNames: ["describe", "it", "suite", "test"],
          message: "Put the test in a file named <file>.test.ts, because one in a test helper never runs.",
        },
        { name: "node:test", message: "Use Vitest, because nothing runs a test of the runner built into Node.js." },
      ],
      "no-restricted-syntax": [
        "error",
        ...typescriptSyntax,
        ...noDynamicTestRunner("Import what a helper needs, such as expect or vi, at the top of the file."),
      ],
    },
  },
  {
    // Stands after the rules for tests and their helpers, because the contract holds types only in these files too.
    files: ["packages/contract/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...typescriptSyntax, ...onlyTypes] },
  },
  {
    files: ["**/*.{js,jsx,mjs,cjs}"],
    ignores: ["*.test.mjs"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: "^(vitest|node:test)$", message: PUT_THE_TEST_AT_THE_ROOT }] },
      ],
      "no-restricted-syntax": ["error", ...everyTestRuns, ...noDynamicTestRunner(PUT_THE_TEST_AT_THE_ROOT)],
    },
  },
  {
    // These run before the version of Node.js is checked, so an old one has to understand them. The last two selectors
    // stand for what ECMAScript 2020 has and the oldest of these versions do not.
    files: ["packages/cli/bin/{claude-lens,node-version}.mjs"],
    languageOptions: { ecmaVersion: 2020 },
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: "^(?!(console|process|\\./node-version\\.mjs)$)", message: OLD_NODE_READS_THIS }] },
      ],
      "no-restricted-syntax": [
        "error",
        ...everyTestRuns,
        ...noDynamicTestRunner(PUT_THE_TEST_AT_THE_ROOT),
        { selector: "ChainExpression", message: OLD_NODE_READS_THIS },
        { selector: "LogicalExpression[operator='??']", message: OLD_NODE_READS_THIS },
      ],
    },
  },
  {
    // The boundaries, the tests and the coverage mark know only .ts and .tsx, so no other kind of file may hold code.
    files: ["**/*.{mts,cts}", "{packages/*/src,end-to-end}/**/*.{js,jsx,mjs,cjs}"],
    languageOptions: { parser: typescript.parser },
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "Program", message: "Name this file .ts or .tsx, because the other checks do not see it." },
      ],
    },
  },
]);
