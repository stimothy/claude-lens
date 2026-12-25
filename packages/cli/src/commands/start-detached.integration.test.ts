import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, Mock, onTestFinished, test, vi } from "vitest";

import { BackgroundServer, startInBackground } from "../background";
import { isAlive, ServerFinder, Servers } from "../running-server";
import { MadeUpSurroundings } from "./made-up-surroundings.test-helper";
import { runCommand } from "./run-command";
import { Surroundings } from "./surroundings";
import { Places } from "@claude-lens/server";

// Nearly as long as a test may take, because a busy machine can need long to end a program.
const LONGEST_WAIT_IN_MILLISECONDS = 4500;
// Does what the server does for a command, with code that Node.js can run without a build.
const MADE_UP_SERVER = `
  const { writeFileSync } = require("node:fs");
  const write = (text) => console.log(new Date().toISOString() + " [" + process.pid + "] " + text);
  const startedAt = new Date().toISOString();
  const health = { name: "claude-lens", build: null, startedAt, processId: process.pid, webApp: "ready" };
  const server = require("node:http").createServer((request, response) => response.end(JSON.stringify(health)));
  server.listen(0, "127.0.0.1", () => {
    const { port } = server.address();
    write("claude-lens listens on http://127.0.0.1:" + port);
    write("The oven is hot.");
    writeFileSync("server.json", JSON.stringify({ port, processId: process.pid, startedAt }));
  });
  setTimeout(() => process.exit(), 60_000);
`;

/** A home folder that only this test has, and a made-up server that runs in a process of its own. */
class TemporaryHome extends MadeUpSurroundings {
  readonly started: BackgroundServer[] = [];
  private readonly folder: string = realpathSync(mkdtempSync(join(tmpdir(), "claude-lens-detached-")));
  private readonly program: string = join(this.folder, "made-up-server.cjs");
  /** Starts the program of the test, and ends it with the test. */
  override readonly startInBackground: Mock<Surroundings["startInBackground"]> = vi.fn<
    Surroundings["startInBackground"]
  >(async (port: number | undefined, places: Places): Promise<BackgroundServer> => {
    const server: BackgroundServer = await startInBackground(this.program, port, places);
    this.started.push(server);

    return server;
  });

  constructor(code: string) {
    super();
    writeFileSync(this.program, code);
    onTestFinished(async (): Promise<void> => {
      for (const server of this.started) {
        if (!server.hasEnded()) {
          process.kill(server.processId, "SIGKILL");
        }
        await vi.waitUntil((): boolean => server.hasEnded(), LONGEST_WAIT_IN_MILLISECONDS);
      }
      rmSync(this.folder, { recursive: true });
    });
  }

  /** Lets real time pass, because a real process needs it. */
  override get clock(): Surroundings["clock"] {
    return {
      now: (): number => performance.now(),
      pause: (milliseconds: number): Promise<void> =>
        new Promise((resolve: () => void): void => {
          setTimeout(resolve, milliseconds);
        }),
    };
  }

  override homeFolder(): string {
    return this.folder;
  }

  override serversOf(serverFile: string): Servers {
    return new ServerFinder(serverFile, isAlive);
  }
}

test("a server is found in the process that was started, and goes on when the command is done", async (): Promise<void> => {
  const home = new TemporaryHome(MADE_UP_SERVER);

  const code: number = await runCommand(["start", "--detached", "--port", "0"], home);

  const [server]: BackgroundServer[] = home.started;
  expect(home.lines).toEqual([
    ["warn", "The oven is hot."],
    [
      "say",
      expect.stringMatching(
        new RegExp(
          `^claude-lens runs in the background on http://127\\.0\\.0\\.1:\\d+ \\(process ${server?.processId}\\)\\.\n`,
        ),
      ),
    ],
  ]);
  expect(server?.hasEnded()).toBe(false);
  expect(code).toBe(0);
});

test("a server that Node.js cannot load is told with what Node.js says", async (): Promise<void> => {
  const home = new TemporaryHome('require("./missing");');

  const code: number = await runCommand(["start", "--detached"], home);

  expect(home.lines).toEqual([
    ["warn", expect.stringContaining("Error: Cannot find module './missing'")],
    [
      "warn",
      expect.stringMatching(/^The server that was started in the background has ended \(process \d+\)\. Its log: /),
    ],
  ]);
  expect(code).toBe(1);
});
