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
  ["200_000", 200_000],
  ["1_000_000", 1_000_000],
  ["2e5", 200_000],
  ["2.5E5", 250_000],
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

test.each<[string, number]>([
  ["5_0", 50],
  ["5e1", 50],
  ["1E+2", 100],
])("the percentage reads %s as %i", (value: string, percentage: number): void => {
  expect(readVariable("CLAUDE_AUTOCOMPACT_PCT_OVERRIDE", value).variables.percentage).toBe(percentage);
});

test.each<[string, number]>([
  ["300_000", 300_000],
  ["3e5", 300_000],
])("the variable for the context window reads %s as %i tokens", (value: string, tokens: number): void => {
  expect(readVariable("CLAUDE_CODE_MAX_CONTEXT_TOKENS", value).variables.contextWindow).toBe(tokens);
});

test("a variable that is set to an empty text, which cancels one of the terminal, sets nothing", (): void => {
  const reading: FieldsReading = read({
    env: {
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: "",
      CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "",
      DISABLE_AUTO_COMPACT: "",
      DISABLE_COMPACT: "",
      CLAUDE_CODE_DISABLE_1M_CONTEXT: "",
      CLAUDE_CODE_MAX_CONTEXT_TOKENS: "",
    },
  });

  expect(reading).toEqual({ file: "read", fields: NOTHING_SET });
});

test.each<[string, string]>([
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "auto"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "0"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "-200000"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "+200000"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "200 k"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "200K"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "1m"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "2_00k"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "2e2k"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "2_0e4"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "200__000"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "_200000"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "200000_"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "200000.5"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "2.000005e5"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", "2e400"],
  ["CLAUDE_CODE_AUTO_COMPACT_WINDOW", " "],
  ["CLAUDE_AUTOCOMPACT_PCT_OVERRIDE", "0"],
  ["CLAUDE_AUTOCOMPACT_PCT_OVERRIDE", "101"],
  ["CLAUDE_AUTOCOMPACT_PCT_OVERRIDE", "50%"],
  ["DISABLE_AUTO_COMPACT", "2"],
  ["CLAUDE_CODE_DISABLE_1M_CONTEXT", "please"],
  ["CLAUDE_CODE_MAX_CONTEXT_TOKENS", "300k"],
])("the variable %s with the wrong text %j is counted and passed over", (name: string, value: string): void => {
  const reading: FieldsReading = read({ autoCompactWindow: 300_000, env: { [name]: value } });

  expect(reading).toEqual({ file: "read", fields: { ...NOTHING_SET, window: 300_000, valuesNotUnderstood: 1 } });
});

test.each<[unknown]>([
  [{ autoCompactEnabled: "false" }],
  [{ autoCompactWindow: "200000" }],
  [{ autoCompactWindow: "auto" }],
  [{ autoCompactWindow: 99_999 }],
  [{ autoCompactWindow: 200_000.5 }],
  [{ autoCompactWindow: null }],
  [{ modelSettings: [{ autoCompactWindow: 200_000 }] }],
  [{ modelSettings: { [LARGE_MODEL]: 200_000 } }],
  [{ modelSettings: { [LARGE_MODEL]: { autoCompactWindow: "200k" } } }],
  [{ modelSettings: { [LARGE_MODEL]: { autoCompactWindow: 99_999 } } }],
  [{ modelSettings: { "my-gateway-opus": { autoCompactWindow: "200k" } } }],
  [{ env: "DISABLE_COMPACT=1" }],
  [{ env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: 200_000 } }],
  [{ env: { DISABLE_COMPACT: true } }],
])("a file with the setting %j is doubtful, and nothing of it is taken", (wrong: unknown): void => {
  const sound: unknown = { env: { DISABLE_AUTO_COMPACT: "1" }, autoCompactEnabled: false };

  const reading: FieldsReading = read({ ...Object(sound), ...Object(wrong) } as unknown);

  expect(reading).toEqual({ file: "doubtful", fields: { ...NOTHING_SET, valuesNotUnderstood: 1 } });
});

test.each([
  ['{"autoCompactWindow":300000}', "doubtful"],
  ["[]", "otherShape"],
  ["{", "notJson"],
])("behind a byte order mark, %s is %s, and nothing of it is taken", (text: string, file: string): void => {
  expect(readAutoCompactFields(`\uFEFF${text}`, madeUpCatalog())).toEqual({ file, fields: NOTHING_SET });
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

test.each<[string, unknown, number | null]>([
  [LARGE_MODEL, { effortLevel: "high" }, 300_000],
  [LARGE_MODEL, { effortLevel: "high" }, null],
  [LARGE_MODEL, { colour: "blue" }, 300_000],
  [LARGE_MODEL, {}, 300_000],
  [`${LARGE_MODEL}[1m]`, { effortLevel: "high" }, 300_000],
])(
  "the entry %s with %j sets no window, so the one for all models stands, which is %j",
  (key: string, entry: unknown, window: number | null): void => {
    const forAllModels: unknown = window === null ? {} : { autoCompactWindow: window };

    const reading: FieldsReading = read({ ...Object(forAllModels), modelSettings: { [key]: entry } } as unknown);

    expect(reading).toEqual({ file: "read", fields: { ...NOTHING_SET, window } });
  },
);

test("an entry for a model that is not known is only counted, and only when it sets a window", (): void => {
  const { fields }: FieldsReading = read({
    modelSettings: {
      "my-gateway-opus": { autoCompactWindow: 500_000 },
      constructor: { autoCompactWindow: "auto" },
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
