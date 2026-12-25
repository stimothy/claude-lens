import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, Mock, onTestFinished, test, vi } from "vitest";

import { BrowserNotOpenedError } from "./browser";
import { OpeningProgram } from "./opening-program";
import { SystemBrowser } from "./system-browser";

// Only for a program that never ends, so that no slow machine can make a test of another one fail.
const SHORT_WAIT_IN_MILLISECONDS = 50;
// Nearly as long as a test may take, because a busy machine can need long to start a program.
const LONGEST_WAIT_IN_MILLISECONDS = 4500;
const ADDRESS = "http://127.0.0.1:4000";

// No test here may ever start the program of the system: each one gives a program that it has written itself.
test("the program gets the address behind its own words, as they are and without a terminal", async (): Promise<void> => {
  const { name, heard }: MadeUpProgram = programThat("");

  await browserWith(name, ["first word", "$(echo second); *"]).open(ADDRESS);

  expect(heard()).toMatchObject({
    words: ["first word", "$(echo second); *", ADDRESS],
    input: "",
    isOwnGroup: true,
  });
});

test("what the program writes reaches no terminal", async (): Promise<void> => {
  const { name, folder }: MadeUpProgram = programThat(`
    const isNothing = (stream) => fs.fstatSync(stream).ino === fs.statSync("/dev/null").ino;
    fs.writeFileSync(__dirname + "/streams", JSON.stringify([1, 2].map(isNothing)));
  `);

  await browserWith(name).open(ADDRESS);

  expect(readFileSync(join(folder, "streams"), "utf8")).toBe("[true,true]");
});

test("a program that is not there is told", async (): Promise<void> => {
  await expect(new SystemBrowser(noProgram()).open(ADDRESS)).rejects.toMatchObject({
    name: "BrowserNotOpenedError",
    cause: { code: "ENOENT" },
  });
});

test.each<[string, string]>([
  ["fails", "process.exit(3);"],
  ["is killed", 'process.kill(process.pid, "SIGKILL");'],
])("a program that %s has opened no page", async (_name: string, code: string): Promise<void> => {
  await expect(browserWith(programThat(code).name).open(ADDRESS)).rejects.toThrow(BrowserNotOpenedError);
});

test("a program that goes on is left alone, because it can last as long as the browser", async (): Promise<void> => {
  // Ends once the test has removed it, or by itself when the run of the tests is cut short.
  const { name, heard }: MadeUpProgram = programThat(`
    setInterval(() => fs.existsSync(name) || process.exit(), 50);
    setTimeout(() => process.exit(), 60_000);
  `);

  await browserWith(name, [], SHORT_WAIT_IN_MILLISECONDS).open(ADDRESS);

  // The command would otherwise not end before the program does.
  expect(process.getActiveResourcesInfo()).not.toContain("ProcessWrap");
  await vi.waitUntil((): boolean => heard() !== null, LONGEST_WAIT_IN_MILLISECONDS);
  expect((): boolean => process.kill(heard()?.processId ?? Number.NaN, 0)).not.toThrow();
});

test("a program has three seconds to fail unless its browser says otherwise", async (): Promise<void> => {
  const timeout: Mock = vi.spyOn(AbortSignal, "timeout");
  onTestFinished((): void => timeout.mockRestore());

  await expect(new SystemBrowser(noProgram()).open(ADDRESS)).rejects.toThrow(BrowserNotOpenedError);

  expect(timeout).toHaveBeenCalledExactlyOnceWith(3000);
});

/** What a made-up program was given. */
interface Heard {
  words: string[];
  input: string;
  isOwnGroup: boolean;
  processId: number;
}

/** A program that a test has written in a folder of its own. */
interface MadeUpProgram {
  name: string;
  folder: string;
  /** Tells what it was given, or `null` when it has not come so far. */
  heard: () => Heard | null;
}

function browserWith(
  program: string,
  words: string[] = [],
  longestOpening: number = LONGEST_WAIT_IN_MILLISECONDS,
): SystemBrowser {
  return new SystemBrowser({ name: process.execPath, words: [program, ...words] }, longestOpening);
}

/** Names a program that is not there, in a folder in which no other user of the computer can put one. */
function noProgram(): OpeningProgram {
  return { name: join(temporaryFolder(), "no-such-program"), words: [] };
}

function temporaryFolder(): string {
  const folder: string = mkdtempSync(join(tmpdir(), "claude-lens browser-"));
  onTestFinished((): void => rmSync(folder, { recursive: true }));

  return folder;
}

/** Writes a program that keeps what it was given and then does what the test says. */
function programThat(code: string): MadeUpProgram {
  const folder: string = temporaryFolder();
  const name: string = join(folder, "made-up-browser.cjs");
  const file: string = join(folder, "heard.json");
  writeFileSync(
    name,
    `const fs = require("node:fs");
    const name = __filename;
    const isOwnGroup = (() => { try { return process.kill(-process.pid, 0); } catch { return false; } })();
    const heard = { words: process.argv.slice(2), input: fs.readFileSync(0, "utf8"), isOwnGroup, processId: process.pid };
    fs.writeFileSync(__dirname + "/heard.new", JSON.stringify(heard));
    fs.renameSync(__dirname + "/heard.new", __dirname + "/heard.json");
    ${code}`,
  );

  return {
    name,
    folder,
    heard: (): Heard | null => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Heard) : null),
  };
}
