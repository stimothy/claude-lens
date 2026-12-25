import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";

import { BackgroundServer } from "./background-server";
import { LogUnusableError } from "./log-unusable-error";
import { startInBackground } from "./start-in-background";
import { Places, placesIn } from "@claude-lens/server";

// Nearly as long as a test may take, because a busy machine can need long to start a program.
const LONGEST_WAIT_IN_MILLISECONDS = 4500;
// Ends by itself long after its test, because nothing else ends it when the run of the tests is cut short.
const STAYS = "setTimeout(() => undefined, 60_000);";
const TELLS_ITS_SURROUNDINGS = `
  const { fstatSync, readFileSync } = require("node:fs");
  const streams = [1, 2].map((stream) => fstatSync(stream).ino);
  console.log(JSON.stringify({
    words: process.argv.slice(2), folder: process.cwd(), input: readFileSync(0, "utf8"), streams,
  }));
`;

test("a server runs on its own, away from the terminal and in the data folder", async (): Promise<void> => {
  const places: Places = placesOfTheTest();

  const server: BackgroundServer = await start(TELLS_ITS_SURROUNDINGS + STAYS, places);
  await vi.waitUntil((): boolean => server.words().length > 0, LONGEST_WAIT_IN_MILLISECONDS);

  const log: number = statSync(places.logFile).ino;
  expect(JSON.parse(server.words().join(""))).toEqual({
    words: [],
    folder: realpathSync(places.dataFolder),
    input: "",
    streams: [log, log],
  });
  expect(server.hasEnded()).toBe(false);
  // The process leads a group of its own, so what is typed into the terminal of the command does not reach it.
  expect((): boolean => process.kill(-server.processId, 0)).not.toThrow();
});

test("the port for this start is handed on", async (): Promise<void> => {
  const server: BackgroundServer = await start("console.log(process.argv.slice(2));", placesOfTheTest(), 4000);

  await vi.waitUntil((): boolean => server.hasEnded(), LONGEST_WAIT_IN_MILLISECONDS);

  expect(server.words()).toEqual(["[ '4000' ]"]);
});

test("the data folder and the log are made before the server starts, and only the user may read them", async (): Promise<void> => {
  const places: Places = placesOfTheTest();

  await start("", places);

  expect(modeOf(places.dataFolder)).toBe(0o700);
  expect(modeOf(places.logFile)).toBe(0o600);
});

test("a log that others may read is closed to them, and keeps what it holds", async (): Promise<void> => {
  const places: Places = placesOfTheTest();
  mkdirSync(places.dataFolder);
  writeFileSync(places.logFile, "What an earlier server wrote.\n", { mode: 0o644 });

  const server: BackgroundServer = await start('console.error("It fails.");', places);
  await vi.waitUntil((): boolean => server.hasEnded(), LONGEST_WAIT_IN_MILLISECONDS);

  expect(modeOf(places.logFile)).toBe(0o600);
  expect(readFileSync(places.logFile, "utf8")).toBe("What an earlier server wrote.\nIt fails.\n");
  expect(server.words()).toEqual(["It fails."]);
});

test("a server that is killed has ended too", async (): Promise<void> => {
  const server: BackgroundServer = await start(STAYS, placesOfTheTest());

  process.kill(server.processId, "SIGKILL");

  await vi.waitUntil((): boolean => server.hasEnded(), LONGEST_WAIT_IN_MILLISECONDS);
});

test("nothing is started when the log cannot be opened", async (): Promise<void> => {
  const places: Places = placesOfTheTest();
  mkdirSync(places.logFile, { recursive: true });

  await expect(start("", places)).rejects.toThrow(LogUnusableError);
});

test("a process that the system cannot start is told", async (): Promise<void> => {
  const { execPath }: NodeJS.Process = process;
  onTestFinished((): void => {
    process.execPath = execPath;
  });
  // In a folder in which no other user of the computer can put a program.
  process.execPath = join(temporaryFolder(), "no-such-program");

  await expect(startInBackground("made-up-server.cjs", undefined, placesOfTheTest())).rejects.toMatchObject({
    code: "ENOENT",
  });
});

function placesOfTheTest(): Places {
  return placesIn(temporaryFolder());
}

/** Starts a program that a test has written, and ends it with the test. */
async function start(code: string, places: Places, port?: number): Promise<BackgroundServer> {
  const program: string = join(temporaryFolder(), "made-up-server.cjs");
  writeFileSync(program, code);
  const server: BackgroundServer = await startInBackground(program, port, places);
  onTestFinished(async (): Promise<void> => {
    if (!server.hasEnded()) {
      process.kill(server.processId, "SIGKILL");
    }
    await vi.waitUntil((): boolean => server.hasEnded(), LONGEST_WAIT_IN_MILLISECONDS);
  });

  return server;
}

function temporaryFolder(): string {
  const folder: string = mkdtempSync(join(tmpdir(), "claude-lens background-"));
  onTestFinished((): void => rmSync(folder, { recursive: true }));

  return folder;
}

function modeOf(path: string): number {
  return statSync(path).mode & 0o777;
}
