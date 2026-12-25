import {
  appendFileSync,
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, onTestFinished, test } from "vitest";

import { LogFile } from "./log-file";
import { NodeProgram, Terminal } from "@claude-lens/server";

const MOST_BYTES = 1_048_576;
const TIME = new Date("2026-12-24T13:20:00.000Z");
const HEAD = "2026-12-24T13:20:00.000Z [4711] ";

let file: string;
let log: LogFile;

beforeEach((): void => {
  const folder: string = mkdtempSync(join(tmpdir(), "claude-lens-log-"));
  onTestFinished((): void => rmSync(folder, { recursive: true }));
  file = join(folder, "server.log");
  log = new LogFile(file, { now: (): Date => TIME, processId: 4711 });
});

test("each text becomes an entry at the end of the log, which only the user may read", (): void => {
  writeFileSync(file, "What was there.\n", { mode: 0o600 });

  log.write("The oven is on.\n");
  log.write("The oven is hot.\n");

  expect(contentOf(file)).toBe(`What was there.\n${HEAD}The oven is on.\n${HEAD}The oven is hot.\n`);
});

test("a log that was removed while the server runs is made again, and only the user may read it", (): void => {
  log.write("The oven is on.\n");

  expect(contentOf(file)).toBe(`${HEAD}The oven is on.\n`);
  expect(modeOf(file)).toBe(0o600);
});

test("an entry of this process carries its ID and the time of now", (): void => {
  const before: number = Date.now();

  new LogFile(file).write("The oven is on.\n");

  const [, time, processId]: string[] = /^(\S+) \[(\d+)\] The oven is on\.\n$/.exec(contentOf(file)) ?? [];
  expect(processId).toBe(String(process.pid));
  expect(Date.parse(time ?? "")).toBeGreaterThanOrEqual(before);
  expect(Date.parse(time ?? "")).toBeLessThanOrEqual(Date.now());
});

test("a log is filled up to 1 MB, and then kept as the older one while it begins anew", (): void => {
  const text = "The oven is on.\n";
  const almostFull: string = "a".repeat(MOST_BYTES - HEAD.length - text.length);
  writeFileSync(`${file}.1`, "The oldest entries.");
  writeFileSync(file, almostFull, { mode: 0o600 });

  log.write(text);
  const sizeOfFullLog: number = statSync(file).size;
  log.write("é\n");

  expect(sizeOfFullLog).toBe(MOST_BYTES);
  expect(contentOf(file)).toBe(`${HEAD}é\n`);
  expect(contentOf(`${file}.1`) === `${almostFull}${HEAD}${text}`).toBe(true);
  expect(modeOf(`${file}.1`)).toBe(0o600);
});

test("what the process itself writes to its output stands in the log also after it has begun anew", (): void => {
  writeFileSync(file, "a".repeat(MOST_BYTES));
  const output: number = openSync(file, "a");
  onTestFinished((): void => closeSync(output));

  log.write("The oven is on.\n");
  writeSync(output, "Node.js fails.\n");

  expect(contentOf(file)).toBe(`${HEAD}The oven is on.\nNode.js fails.\n`);
});

test("what others have written to the log counts for its size, in bytes and not in characters", (): void => {
  log.write("The oven is on.\n");
  appendFileSync(file, "é".repeat(MOST_BYTES / 2 - 20));

  log.write("The oven is hot.\n");

  expect(contentOf(file)).toBe(`${HEAD}The oven is hot.\n`);
});

test("a text that is larger than a whole log is refused and leaves the log as it is", (): void => {
  log.write("The oven is on.\n");

  expect((): void => log.write("a".repeat(MOST_BYTES))).toThrow(RangeError);
  expect(contentOf(file)).toBe(`${HEAD}The oven is on.\n`);
});

test("an entry that cannot be written is dropped by the one place that writes", (): void => {
  mkdirSync(file);
  const terminal = new Terminal(log, log);

  terminal.dropFailedWrites();

  expect((): void => terminal.warn("The oven is hot.")).not.toThrow();
});

test("what a program tells of an error stands in the log in its closed form, as one entry", (): void => {
  const program = new NodeProgram({ output: log, errorOutput: log });

  program.say("The oven is on.");
  program.report(new TypeError("SECRET"));

  const [first, second, ...more]: string[] = contentOf(file).split(HEAD).slice(1);
  expect(first).toBe("The oven is on.\n");
  expect(second).toMatch(/^TypeError: <withheld>\n {4}at [^]*\n$/);
  expect(more).toEqual([]);
  expect(contentOf(file)).not.toContain("SECRET");
});

test.each<[string, number]>([
  ["before the first entry", 0],
  ["between two entries", 60],
])("what was added is read whole when the log begins anew %s", (_name: string, rest: number): void => {
  writeFileSync(file, "a".repeat(MOST_BYTES - rest));
  const size: number = log.size();

  log.write("The oven is on.\n");
  const added: string = log.readFrom(size);
  log.write("The oven is hot.\n");
  const addedToBoth: string = log.readFrom(size);

  expect(added).toBe(`${HEAD}The oven is on.\n`);
  expect(addedToBoth).toBe(`${HEAD}The oven is on.\n${HEAD}The oven is hot.\n`);
});

test("a log that is not there is empty", (): void => {
  expect(log.size()).toBe(0);
  expect(log.readFrom(10)).toBe("");
});

function contentOf(path: string): string {
  return readFileSync(path, "utf8");
}

function modeOf(path: string): number {
  return statSync(path).mode & 0o777;
}
