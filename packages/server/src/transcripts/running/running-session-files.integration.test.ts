import { mkdirSync, readdirSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { RunningSessionsReading } from "../../sessions";
import { LocalComputer, SystemComputer } from "./local-computer";
import { RunningSessionFiles } from "./running-session-files";

const COMPUTER_START = new Date("2026-01-15T10:00:00Z");
const BEFORE_THE_START = new Date("2026-01-15T09:59:59Z");
const MARKER = '{"pid":41,"sessionId":"session-1","cwd":"/made-up","status":"busy"}';

test("a session runs while the process of its marker lives", async (): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [41, 43] });
  files.write("41.json", MARKER);
  files.write("42.json", '{"sessionId":"session-2"}');
  files.write("43.json", '{"sessionId":"session-3"}');

  const reading: RunningSessionsReading = await files.running.now();

  expect(reading).toEqual({ sessionIds: new Set(["session-1", "session-3"]), isComplete: true });
});

test("nobody runs a session where Claude Code never made the folder", async (): Promise<void> => {
  const running = new RunningSessionFiles(join(temporaryFolder(), ".claude"));

  expect(await running.now()).toEqual({ sessionIds: new Set(), isComplete: true });
});

test("nothing is known when the folder cannot be listed", async (): Promise<void> => {
  const claudeFolder: string = temporaryFolder();
  writeFileSync(join(claudeFolder, "sessions"), "");

  expect(await new RunningSessionFiles(claudeFolder).now()).toEqual({ sessionIds: new Set(), isComplete: false });
});

test.each([
  "41.json.tmp",
  "41.key",
  "a41.json",
  "-41.json",
  "0.json",
  "000.json",
  "2147483648.json",
  "99999999999999999999.json",
])("%s is no marker, and its process is not asked for", async (name: string): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [] });
  files.write(name, "no marker");

  const reading: RunningSessionsReading = await files.running.now();

  expect(reading).toEqual({ sessionIds: new Set(), isComplete: true });
  expect(files.askedFor).toEqual([]);
});

test("the greatest number of a process is still one", async (): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [2_147_483_647] });
  files.write("2147483647.json", MARKER);

  expect((await files.running.now()).sessionIds).toEqual(new Set(["session-1"]));
});

test.each([
  ["is cut off", '{"sessionId":"sess'],
  ["is empty", ""],
  ["names no session", '{"pid":41}'],
  ["names a session of another form", '{"sessionId":7}'],
  ["names an empty session", '{"sessionId":""}'],
  ["is too large", JSON.stringify({ sessionId: "session-1", more: "a".repeat(65_536) })],
])(
  "a marker of a living process that %s leaves open what else runs",
  async (_case: string, content: string): Promise<void> => {
    const files = new MadeUpMarkers({ alive: [41, 43] });
    files.write("41.json", content);
    files.write("43.json", '{"sessionId":"session-3"}');

    const reading: RunningSessionsReading = await files.running.now();

    expect(reading).toEqual({ sessionIds: new Set(["session-3"]), isComplete: false });
  },
);

test("a marker that cannot be read says nothing once its process is gone", async (): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [] });
  files.write("41.json", "{");

  expect((await files.running.now()).isComplete).toBe(true);
});

test.each([
  ["a link", (path: string): void => symlinkSync(join(path, "../../elsewhere.json"), path)],
  ["a folder", (path: string): void => mkdirSync(path)],
])("%s in the place of a marker is not opened", async (_case: string, put: (path: string) => void): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [41] });
  writeFileSync(join(files.claudeFolder, "elsewhere.json"), MARKER);
  put(files.pathOf("41.json"));

  expect(await files.running.now()).toEqual({ sessionIds: new Set(), isComplete: false });
});

test("a marker from before the start of the computer names another process", async (): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [41, 43] });
  files.write("41.json", MARKER, BEFORE_THE_START);
  files.write("43.json", "{", BEFORE_THE_START);

  expect(await files.running.now()).toEqual({ sessionIds: new Set(), isComplete: true });
});

test("a marker that is being written is read once more", async (): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [41] });
  files.write("41.json", '{"sessionId":"sess');
  // The start of the computer is asked for at each look at a file, so the second look finds the marker whole.
  files.onSecondLook = (): void => files.write("41.json", MARKER);

  expect(await files.running.now()).toEqual({ sessionIds: new Set(["session-1"]), isComplete: true });
});

test("the own process lives, one without a number does not, and a file of now is newer than the computer's start", (): void => {
  const file: string = join(temporaryFolder(), "now");
  writeFileSync(file, "");
  const computer = new SystemComputer();

  // No system gives out a number as high as the second one.
  expect([process.pid, 2_147_483_647].map((id: number): boolean => computer.isAlive(id))).toEqual([true, false]);
  expect(computer.startedAt()).toBeGreaterThan(0);
  expect(computer.startedAt()).toBeLessThan(statSync(file).mtimeMs);
});

test("nothing in the folder is changed", async (): Promise<void> => {
  const files = new MadeUpMarkers({ alive: [41] });
  files.write("41.json", MARKER);
  files.write("42.json", MARKER);

  await files.running.now();

  expect(readdirSync(join(files.claudeFolder, "sessions"))).toEqual(["41.json", "42.json"]);
});

/** Markers in a folder of the test's own, on a computer of which the test says what lives. */
class MadeUpMarkers implements LocalComputer {
  readonly claudeFolder: string = temporaryFolder();
  readonly running: RunningSessionFiles = new RunningSessionFiles(this.claudeFolder, this);
  readonly askedFor: number[] = [];
  onSecondLook: () => void = (): void => undefined;

  private readonly alive: number[];
  private looks = 0;

  constructor({ alive }: { alive: number[] }) {
    this.alive = alive;
    mkdirSync(join(this.claudeFolder, "sessions"));
  }

  isAlive(processId: number): boolean {
    this.askedFor.push(processId);

    return this.alive.includes(processId);
  }

  startedAt(): number {
    this.looks += 1;
    if (this.looks === 2) {
      this.onSecondLook();
    }

    return COMPUTER_START.getTime();
  }

  pathOf(name: string): string {
    return join(this.claudeFolder, "sessions", name);
  }

  write(name: string, content: string, time: Date = COMPUTER_START): void {
    writeFileSync(this.pathOf(name), content);
    utimesSync(this.pathOf(name), time, time);
  }
}
