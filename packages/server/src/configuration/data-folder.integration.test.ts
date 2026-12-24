import { chmodSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { createDataFolder } from "./data-folder";
import { temporaryFolder } from "./temporary-folder.test-helper";

test("a new data folder can be read only by the user", (): void => {
  const dataFolder: string = join(temporaryFolder(), "data");

  createDataFolder(dataFolder);

  expect(permissionsOf(dataFolder)).toBe("700");
});

test("a data folder that others could read is closed to them and keeps its files", (): void => {
  const dataFolder: string = join(temporaryFolder(), "data");
  mkdirSync(dataFolder);
  chmodSync(dataFolder, 0o755);
  writeFileSync(join(dataFolder, "history.db"), "kept");

  createDataFolder(dataFolder);

  expect(permissionsOf(dataFolder)).toBe("700");
  expect(statSync(join(dataFolder, "history.db")).size).toBe("kept".length);
});

function permissionsOf(path: string): string {
  return (statSync(path).mode & 0o777).toString(8);
}
