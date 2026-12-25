import { expect, test } from "vitest";

import { readSettings, SettingsReading } from "./settings";

const FILE = "/home/ada/.claude-lens/settings.json";

test.each<[string, string, number]>([
  ["without a port gives the default one", "{}", 25367],
  ["with the lowest port", '{ "port": 1024 }', 1024],
  ["with the highest port", '{ "port": 65535 }', 65535],
  ["that starts with a byte order mark", '\uFEFF{ "port": 4000 }', 4000],
])("a file %s", (_name: string, text: string, port: number): void => {
  const reading: SettingsReading = readSettings(text, FILE);

  expect(reading).toEqual({ settings: { port }, warnings: [] });
});

test("a setting that is not known is named in a warning and changes nothing", (): void => {
  const reading: SettingsReading = readSettings('{ "port": 4000, "prot": 5000, "openBrowser": false }', FILE);

  expect(reading).toEqual({
    settings: { port: 4000 },
    warnings: [
      `${FILE} holds the setting "prot", which this version of claude-lens does not know.`,
      `${FILE} holds the setting "openBrowser", which this version of claude-lens does not know.`,
    ],
  });
});

test.each<[string, string, string]>([
  ["is no port", "1023", "has to be a whole number from 1024 to 65535"],
  ["is null", "null", "has to be a whole number from 1024 to 65535"],
  ["no browser opens a page at", "6000", "cannot be 6000, because browsers open no page at that port"],
])("a port that %s is refused", (_name: string, port: string, problem: string): void => {
  expect((): SettingsReading => readSettings(`{ "port": ${port} }`, FILE)).toThrow(
    expect.objectContaining({ name: "ConfigurationError", message: `The setting "port" in ${FILE} ${problem}.` }),
  );
});

test.each<[string, string]>([
  ["is empty", ""],
  ["starts with two byte order marks", "\uFEFF\uFEFF{}"],
  ["is cut off", '{ "port": 40'],
  ["holds a list", "[]"],
  ["holds null", "null"],
  ["holds a number", "4000"],
])("a file that %s is refused", (_name: string, text: string): void => {
  expect((): SettingsReading => readSettings(text, FILE)).toThrow(
    expect.objectContaining({
      name: "ConfigurationError",
      message: `${FILE} has to hold a JSON object, such as {"port": 25367}.`,
    }),
  );
});
