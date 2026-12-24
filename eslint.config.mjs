import boundaries from "eslint-plugin-boundaries";
import jsdoc from "eslint-plugin-jsdoc";
import perfectionist from "eslint-plugin-perfectionist";
import { defineConfig, globalIgnores } from "eslint/config";
import { builtinRules } from "eslint/use-at-your-own-risk";
import typescript from "typescript-eslint";

import { boundaryRules, boundarySettings } from "./eslint.boundaries.mjs";

// What each group of rules is for is explained in docs/design/0004-workspace-and-checks.md.

const TYPESCRIPT_FILES = ["**/*.{ts,tsx}"];

// ESLint publishes this list only as @eslint/js, a package of its own that the project does not have.
const recommendedRules = Object.fromEntries(
  [...builtinRules].filter(([, rule]) => rule.meta.docs.recommended).map(([name]) => [name, "error"]),
);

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

const constantsFirst = [
  {
    selector: `Program > :matches([type=${LATER_IN_A_FILE}], ExportNamedDeclaration[declaration.type=${LATER_IN_A_FILE}], ExportDefaultDeclaration) ~ :matches(VariableDeclaration, ExportNamedDeclaration[declaration.type=VariableDeclaration])`,
    message: "Put the constants and variables of a file above its types, classes and functions.",
  },
];

const exportedWhereDeclared = [
  {
    selector: "ExportNamedDeclaration[source=null][specifiers.length>0]",
    message: "Write export where the thing is declared, so that the check of the docblocks sees that it is exported.",
  },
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
  globalIgnores(["**/dist/", "**/coverage/", ".claude/"]),
  {
    // A comment in the code cannot turn a rule off: every exception stands in this file.
    linterOptions: { noInlineConfig: true },
    plugins: { perfectionist },
    rules: {
      ...recommendedRules,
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

      "no-restricted-syntax": ["error", ...explicitTypes, ...constantsFirst, ...exportedWhereDeclared],
      "@typescript-eslint/explicit-function-return-type": [
        "error",
        { allowTypedFunctionExpressions: false, allowDirectConstAssertionInArrowFunctions: false },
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
]);
