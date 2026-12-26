import { expect, test } from "vitest";

import { LARGE_MODEL, madeUpCatalog, SMALL_MODEL } from "../made-up-catalog.test-helper";
import { AutoCompactFields, FieldsReading, NOTHING_SET, readAutoCompactFields } from "./auto-compact-fields";

test("every setting and every variable for auto-compact is taken, and nothing beside them", (): void => {
  const reading: FieldsReading = read({
    $schema: "https://example.com/schema.json",
    model: "opus",
    autoCompactEnabled: false,
    autoCompactWindow: 100_000,
    modelSettings: {
      [LARGE_MODEL]: { effortLevel: "high", autoCompactWindow: 500_000 },
      [SMALL_MODEL]: { autoCompactWindow: "auto" },
    },
    env: {
      ANTHROPIC_API_KEY: "SECRET",
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: "200000",
      CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "50",
      DISABLE_AUTO_COMPACT: "1",
      DISABLE_COMPACT: "1",
      CLAUDE_CODE_DISABLE_1M_CONTEXT: "1",
      CLAUDE_CODE_MAX_CONTEXT_TOKENS: "300000",
    },
  });

  expect(reading).toEqual({
    file: "read",
    fields: {
      isEnabled: false,
      window: 100_000,
      modelWindows: new Map<string, number | "auto">([
        [LARGE_MODEL, 500_000],
        [SMALL_MODEL, "auto"],
      ]),
      variables: {
        window: 200_000,
        percentage: 50,
        isAutoCompactDisabled: true,
        isCompactDisabled: true,
        isExtendedContextDisabled: true,
        contextWindow: 300_000,
      },
      valuesNotUnderstood: 0,
      unknownModels: 0,
    },
  });
});

test("a file without any of them sets nothing", (): void => {
  expect(read({ model: "opus", env: { EDITOR: "vi" }, modelSettings: {} })).toEqual({
    file: "read",
    fields: NOTHING_SET,
  });
});

test.each([
  ["", "notJson"],
  ['{"autoCompactWindow": 200000,}', "notJson"],
  ["[]", "otherShape"],
  ["null", "otherShape"],
  ['"autoCompactWindow"', "otherShape"],
])("the file %j is %s and sets nothing", (text: string, file: string): void => {
  expect(readAutoCompactFields(text, madeUpCatalog())).toEqual({ file, fields: NOTHING_SET });
});

test.each<[string, number]>([
  ["200000", 200_000],
  ["200k", 200_000],
  ["1M", 1_000_000],
  ["200", 200],
])("the variable for the window reads %s as %i tokens", (value: string, tokens: number): void => {
  expect(readVariable("CLAUDE_CODE_AUTO_COMPACT_WINDOW", value).variables.window).toBe(tokens);
});

test.each<[string, boolean]>([
  ["1", true],
  ["TRUE", true],
  ["yes", true],
  ["On", true],
  ["0", false],
  ["false", false],
  ["No", false],
  ["off", false],
])("a variable that is a switch reads %s as %s", (value: string, isOn: boolean): void => {
  expect(readVariable("DISABLE_COMPACT", value).variables.isCompactDisabled).toBe(isOn);
});

test.each<[string, unknown]>([
  ["the settings", { autoCompactEnabled: "false" }],
  ["the settings", { autoCompactWindow: "200000" }],
  ["the settings", { autoCompactWindow: "auto" }],
  ["the settings", { autoCompactWindow: 99_999 }],
  ["the settings", { autoCompactWindow: 200_000.5 }],
  ["the settings", { autoCompactWindow: null }],
  ["the settings", { modelSettings: [{ autoCompactWindow: 200_000 }] }],
  ["the settings", { modelSettings: { [LARGE_MODEL]: 200_000 } }],
  ["the settings", { modelSettings: { [LARGE_MODEL]: { autoCompactWindow: "200k" } } }],
  ["the settings", { modelSettings: { [LARGE_MODEL]: { autoCompactWindow: 99_999 } } }],
  ["the settings", { env: "DISABLE_COMPACT=1" }],
  ["the variables", { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: 200_000 } }],
  ["the variables", { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: "auto" } }],
  ["the variables", { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: "0" } }],
  ["the variables", { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: "-200000" } }],
  ["the variables", { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: "200 k" } }],
  ["the variables", { env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: "9".repeat(400) } }],
  ["the variables", { env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "0" } }],
  ["the variables", { env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "101" } }],
  ["the variables", { env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "50%" } }],
  ["the variables", { env: { DISABLE_AUTO_COMPACT: "" } }],
  ["the variables", { env: { DISABLE_COMPACT: true } }],
  ["the variables", { env: { CLAUDE_CODE_DISABLE_1M_CONTEXT: "please" } }],
  ["the variables", { env: { CLAUDE_CODE_MAX_CONTEXT_TOKENS: "300k" } }],
])("a value of a wrong form in %s is counted and left out: %j", (_place: string, settings: unknown): void => {
  expect(read(settings).fields).toEqual({ ...NOTHING_SET, valuesNotUnderstood: 1 });
});

test.each([
  LARGE_MODEL,
  `${LARGE_MODEL}-20261201`,
  `${LARGE_MODEL}[1m]`,
  `${LARGE_MODEL}-20261201[1M]`,
  "opus",
  "opus[1m]",
  "best",
])("the entry %s belongs to its model", (key: string): void => {
  const { fields }: FieldsReading = read({ modelSettings: { [key]: { autoCompactWindow: 500_000 } } });

  expect(fields.modelWindows).toEqual(new Map([[LARGE_MODEL, 500_000]]));
  expect(fields.unknownModels).toBe(0);
});

test("an entry for a model that is not known is only counted, and only when it sets a window", (): void => {
  const { fields }: FieldsReading = read({
    modelSettings: {
      "my-gateway-opus": { autoCompactWindow: 500_000 },
      constructor: { autoCompactWindow: "of a wrong form" },
      "another-model": { effortLevel: "high" },
    },
  });

  expect(fields).toEqual({ ...NOTHING_SET, unknownModels: 2 });
});

test("of several entries for one model, the one under its own name counts wherever it stands", (): void => {
  const { fields }: FieldsReading = read({
    modelSettings: {
      opus: { autoCompactWindow: 300_000 },
      [LARGE_MODEL]: { autoCompactWindow: 500_000 },
      [`${LARGE_MODEL}[1m]`]: { autoCompactWindow: 700_000 },
    },
  });

  expect(fields.modelWindows).toEqual(new Map([[LARGE_MODEL, 500_000]]));
});

function read(settings: unknown): FieldsReading {
  return readAutoCompactFields(JSON.stringify(settings), madeUpCatalog());
}

function readVariable(name: string, value: string): AutoCompactFields {
  return read({ env: { [name]: value } }).fields;
}
