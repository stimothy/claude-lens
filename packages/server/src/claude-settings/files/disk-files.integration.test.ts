import { execFileSync } from "node:child_process";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { DiskHistoryFiles } from "./disk-history-files";
import { DiskSettingsFile } from "./disk-settings-file";

const LARGEST_FILE_IN_BYTES = 1_048_576;

test("the text of the settings file is read anew each time", async (): Promise<void> => {
  const path: string = join(temporaryFolder(), "settings.json");
  const file = new DiskSettingsFile(path);

  const before: unknown = await file.read();
  writeFileSync(path, "{}");
  const after: unknown = await file.read();

  expect([before, after]).toEqual([{ state: "missing" }, { state: "read", text: "{}" }]);
});

test("a link to a settings file is followed", async (): Promise<void> => {
  const folder: string = temporaryFolder();
  writeFileSync(join(folder, "kept-elsewhere.json"), "{}");
  symlinkSync(join(folder, "kept-elsewhere.json"), join(folder, "settings.json"));

  expect(await new DiskSettingsFile(join(folder, "settings.json")).read()).toEqual({ state: "read", text: "{}" });
});

test.each<[string, (path: string) => void]>([
  ["a folder", (path: string): void => mkdirSync(path)],
  ["a link to itself", (path: string): void => symlinkSync(path, path)],
  ["a named pipe that nobody writes to", (path: string): void => void execFileSync("mkfifo", [path])],
  ["a file that is too large", (path: string): void => writeFileSync(path, " ".repeat(LARGEST_FILE_IN_BYTES + 1))],
])(
  "%s in the place of the settings file is unreadable",
  async (_case: string, put: (path: string) => void): Promise<void> => {
    const path: string = join(temporaryFolder(), "settings.json");
    put(path);

    expect(await new DiskSettingsFile(path).read()).toEqual({ state: "unreadable" });
  },
);

test("the sizes of the database and of its write-ahead log are those of the files", async (): Promise<void> => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  writeFileSync(databaseFile, "a".repeat(5000));
  writeFileSync(`${databaseFile}-wal`, "a".repeat(300));

  expect(await new DiskHistoryFiles(databaseFile).size()).toEqual({ databaseInBytes: 5000, logInBytes: 300 });
});

test("a write-ahead log that is not there has no size, and a database that is not there an unknown one", async (): Promise<void> => {
  const files = new DiskHistoryFiles(join(temporaryFolder(), "history.db"));

  expect(await files.size()).toEqual({ databaseInBytes: null, logInBytes: 0 });
});

test("a size that cannot be read is not known", async (): Promise<void> => {
  const noFolder: string = join(temporaryFolder(), "file");
  writeFileSync(noFolder, "");

  expect(await new DiskHistoryFiles(join(noFolder, "history.db")).size()).toEqual({
    databaseInBytes: null,
    logInBytes: null,
  });
});
