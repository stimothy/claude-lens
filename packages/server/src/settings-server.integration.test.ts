import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, Mock, test, vi } from "vitest";

import { Configuration } from "./configuration";
import { ErrorReport } from "./disclosure";
import { watchTheProcess } from "./silent-process.test-helper";
import { RunningServer } from "./start-server";
import { configurationOfTheTest, startUntilTheTestEnds } from "./started-server.test-helper";
import { ModelAutoCompact, SettingsOverview } from "@claude-lens/contract";

const SECRET = "SECRET";

let expectSilence: () => void;

beforeEach((): void => {
  expectSilence = watchTheProcess();
});

afterEach((): void => {
  expectSilence();
  vi.restoreAllMocks();
});

test("the settings of Claude Code are told as they stand at each request, and stay as they are", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const server: RunningServer = await startUntilTheTestEnds(configuration);

  const before: SettingsOverview = await settingsFrom(server);
  const file: string = haveSettings(
    configuration,
    '{"modelSettings":{"claude-opus-4-8":{"autoCompactWindow":500000}}}',
  );
  const after: SettingsOverview = await settingsFrom(server);

  expect([before.autoCompact.file, after.autoCompact.file]).toEqual(["missing", "read"]);
  expect(windowsOf(before, "claude-opus-4-8")).toEqual([[400_000, "default"]]);
  expect(windowsOf(after, "claude-opus-4-8")).toEqual([[500_000, "modelSetting"]]);
  expect(readFileSync(file, "utf8")).toBe('{"modelSettings":{"claude-opus-4-8":{"autoCompactWindow":500000}}}');
});

test("the models that ship with the tool have the defaults that the documentation of Claude Code gives", async (): Promise<void> => {
  const server: RunningServer = await startUntilTheTestEnds(configurationOfTheTest());

  const settings: SettingsOverview = await settingsFrom(server);

  expect(windowsOf(settings, "claude-sonnet-5-6")).toEqual([[400_000, "default"]]);
  expect(windowsOf(settings, "claude-opus-4-6")).toEqual([
    [200_000, "default"],
    [1_000_000, "default"],
  ]);
  expect(windowsOf(settings, "claude-haiku-4-5")).toEqual([[200_000, "default"]]);
  expect(windowsOf(settings, "claude-mythos-5-2")).toEqual([[null, "notKnown"]]);
});

test("each alias of Claude Code stands for a model that ships with the tool", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const aliases: string[] = ["best", "fable", "haiku", "opus", "sonnet"];
  haveSettings(
    configuration,
    JSON.stringify({
      modelSettings: Object.fromEntries(
        aliases.map((alias: string): [string, unknown] => [alias, { autoCompactWindow: 300_000 }]),
      ),
    }),
  );
  const server: RunningServer = await startUntilTheTestEnds(configuration);

  const { autoCompact }: SettingsOverview = await settingsFrom(server);

  expect(autoCompact.unknownModels).toBe(0);
  expect(
    autoCompact.models
      .filter((model: ModelAutoCompact): boolean => model.source === "modelSetting")
      .map((model: ModelAutoCompact): string => model.id),
  ).toEqual(["claude-fable-5-2", "claude-opus-5-6", "claude-sonnet-5-6", "claude-haiku-5-5"]);
});

test("the size of the history is that of the database that the server uses", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  const server: RunningServer = await startUntilTheTestEnds(configuration);

  const { history }: SettingsOverview = await settingsFrom(server);

  expect(history).toEqual({
    databaseInBytes: statSync(configuration.databaseFile).size,
    logInBytes: expect.any(Number) as unknown,
  });
});

test.each([
  JSON.stringify({ env: { ANTHROPIC_API_KEY: SECRET, DISABLE_COMPACT: SECRET }, [SECRET]: SECRET }),
  `{"env":{"ANTHROPIC_API_KEY":"${SECRET}"},`,
])("no secret and no path of the settings file leaves the server: %s", async (text: string): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveSettings(configuration, text);
  const report: Mock<ErrorReport> = vi.fn();
  const server: RunningServer = await startUntilTheTestEnds(configuration, { report });

  const answer: Response = await fetch(`${server.address}/api/settings`);

  const body: string = await answer.text();
  expect(answer.status).toBe(200);
  expect(answer.headers.get("cache-control")).toBe("no-store");
  expect(body).not.toContain(SECRET);
  expect(body).not.toContain(configuration.claudeFolder);
  expect(body).not.toContain(configuration.dataFolder);
  expect(report).not.toHaveBeenCalled();
});

function haveSettings({ claudeFolder }: Configuration, text: string): string {
  const file: string = join(claudeFolder, "settings.json");
  mkdirSync(claudeFolder, { recursive: true });
  writeFileSync(file, text);

  return file;
}

async function settingsFrom({ address }: RunningServer): Promise<SettingsOverview> {
  return (await (await fetch(`${address}/api/settings`)).json()) as SettingsOverview;
}

function windowsOf({ autoCompact }: SettingsOverview, id: string): unknown[] {
  return autoCompact.models
    .filter((model: ModelAutoCompact): boolean => model.id === id)
    .map(({ windowInTokens, source }: ModelAutoCompact): unknown => [windowInTokens, source]);
}
