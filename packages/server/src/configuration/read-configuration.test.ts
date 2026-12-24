import { join, resolve } from "node:path";
import { expect, test } from "vitest";

import { Configuration } from "./configuration";
import { readConfiguration } from "./read-configuration";

test("the tool keeps its files in a folder of its own in the home folder", (): void => {
  const homeFolder: string = resolve("/home/ada");

  const configuration: Configuration = readConfiguration(homeFolder);

  expect(configuration).toEqual({
    dataFolder: join(homeFolder, ".claude-lens"),
    databaseFile: join(homeFolder, ".claude-lens", "history.db"),
  });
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
