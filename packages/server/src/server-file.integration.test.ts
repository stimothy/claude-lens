import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { temporaryFolder } from "./configuration/temporary-folder.test-helper";
import { readServerFile, removeServerFile, ServerFile, writeServerFile } from "./server-file";

const SERVER: ServerFile = { port: 4000, processId: 4711, startedAt: "2026-12-24T13:20:00.000Z" };

test("what a server writes about itself takes the place of what an earlier one has left", (): void => {
  const folder: string = temporaryFolder();
  const file: string = join(folder, "server.json");
  writeServerFile(file, { ...SERVER, processId: 1 });

  writeServerFile(file, SERVER);

  expect(readServerFile(file)).toEqual(SERVER);
  expect(readdirSync(folder)).toEqual(["server.json"]);
});

test("a file that cannot be written is named, with the error of the system as the cause", (): void => {
  const file: string = join(temporaryFolder(), "server.json");
  mkdirSync(file);

  expect((): void => writeServerFile(file, SERVER)).toThrow(
    expect.objectContaining({
      name: "ServerFileError",
      message: `${file} cannot be written, so claude-lens stop and claude-lens status would not find the server.`,
      cause: expect.objectContaining({ syscall: "rename" }) as unknown,
    }),
  );
});

test("a field that a newer server has added is passed over", (): void => {
  const file: string = fileWith(JSON.stringify({ ...SERVER, host: "127.0.0.1" }));

  expect(readServerFile(file)).toEqual(SERVER);
});

test.each<[string, string]>([
  ["is empty", ""],
  ["is cut off", '{"port": 40'],
  ["holds no object", "null"],
  ["lacks the port", JSON.stringify({ ...SERVER, port: undefined })],
  ["has the port 0", JSON.stringify({ ...SERVER, port: 0 })],
  ["has a port above the highest one", JSON.stringify({ ...SERVER, port: 65536 })],
  ["has a text for a port", JSON.stringify({ ...SERVER, port: "4000" })],
  ["names the process 0, which stands for a whole group", JSON.stringify({ ...SERVER, processId: 0 })],
  ["names a process below 0, which stands for a whole group", JSON.stringify({ ...SERVER, processId: -4711 })],
  ["names a process that no system can have", JSON.stringify({ ...SERVER, processId: 2 ** 31 })],
  ["has a fraction for a process", JSON.stringify({ ...SERVER, processId: 1.5 })],
  ["has a start that is no time", JSON.stringify({ ...SERVER, startedAt: "today" })],
])("a file that %s counts as none", (_name: string, text: string): void => {
  const file: string = fileWith(text);

  expect(readServerFile(file)).toBeNull();
});

test("a file that is missing or cannot be read counts as none", (): void => {
  const folder: string = temporaryFolder();

  expect(readServerFile(join(folder, "server.json"))).toBeNull();
  expect(readServerFile(folder)).toBeNull();
});

test("a file is removed, and one that is gone already is no failure", (): void => {
  const file: string = fileWith("{}");

  removeServerFile(file);
  removeServerFile(file);

  expect((): string => readFileSync(file, "utf8")).toThrow("ENOENT");
});

function fileWith(text: string): string {
  const file: string = join(temporaryFolder(), "server.json");
  writeFileSync(file, text);

  return file;
}
