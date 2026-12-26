import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { Configuration } from "./configuration";
import { readConfiguration } from "./read-configuration";
import { temporaryFolder } from "./temporary-folder.test-helper";

test("the tool keeps its files in a folder of its own in the home folder and needs no settings", (): void => {
  const homeFolder: string = temporaryFolder();

  const configuration: Configuration = readConfiguration(homeFolder);

  expect(configuration).toEqual({
    backupFolder: join(homeFolder, ".claude-lens", "backups"),
    claudeFolder: join(homeFolder, ".claude"),
    dataFolder: join(homeFolder, ".claude-lens"),
    databaseFile: join(homeFolder, ".claude-lens", "history.db"),
    lockFile: join(homeFolder, ".claude-lens", "server.lock"),
    logFile: join(homeFolder, ".claude-lens", "server.log"),
    serverFile: join(homeFolder, ".claude-lens", "server.json"),
    port: 25367,
    warnings: [],
  });
});

test("the settings come from the file in the data folder", (): void => {
  const homeFolder: string = homeFolderWithSettings('{ "port": 4000, "prot": 1 }');

  const configuration: Configuration = readConfiguration(homeFolder);

  expect(configuration.port).toBe(4000);
  expect(configuration.warnings).toEqual([
    expect.stringContaining(`${join(homeFolder, ".claude-lens", "settings.json")} holds the setting "prot"`),
  ]);
});

test("settings that are there but cannot be read are refused, and not taken for none", (): void => {
  const homeFolder: string = temporaryFolder();
  const settingsFile: string = join(homeFolder, ".claude-lens", "settings.json");
  mkdirSync(settingsFile, { recursive: true });

  expect((): Configuration => readConfiguration(homeFolder)).toThrow(
    expect.objectContaining({
      name: "ConfigurationError",
      message: `${settingsFile} cannot be read.`,
      cause: expect.objectContaining({ code: "EISDIR" }) as unknown,
    }),
  );
});

test.each(["", "home/ada"])(
  "a home folder of '%s' is refused, because it names no fixed place",
  (homeFolder: string): void => {
    expect((): Configuration => readConfiguration(homeFolder)).toThrow(
      expect.objectContaining({
        name: "ConfigurationError",
        message: `The home folder has to be an absolute path, but it is "${homeFolder}".`,
      }),
    );
  },
);

function homeFolderWithSettings(settings: string): string {
  const homeFolder: string = temporaryFolder();
  mkdirSync(join(homeFolder, ".claude-lens"));
  writeFileSync(join(homeFolder, ".claude-lens", "settings.json"), settings);

  return homeFolder;
}
