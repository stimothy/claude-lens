import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, Mock, onTestFinished, test, vi } from "vitest";

import { ServerFinder, Servers } from "../running-server";
import { MadeUpSurroundings } from "./made-up-surroundings.test-helper";
import { runCommand } from "./run-command";
import { Surroundings } from "./surroundings";
import { Program, runServer } from "@claude-lens/server";

/** A home folder that only this test has, and a server in the process of the test. */
class TemporaryHome extends MadeUpSurroundings {
  /** Runs the real server, but never on the port at which a person uses the tool. */
  override readonly runServer: Mock<Surroundings["runServer"]> = vi.fn<Surroundings["runServer"]>(
    async (homeFolder: string, { port }: { port?: number | undefined }): Promise<void> => {
      if (port !== 0) {
        throw new Error("A test takes only a port that the system gives.");
      }
      await runServer(homeFolder, { port, program: this.program, webAppFolder: join(homeFolder, "no-web-app") });
    },
  );
  private readonly folder: string = mkdtempSync(join(tmpdir(), "claude-lens-command-"));
  private readonly firstWords: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();

  constructor() {
    super();
    onTestFinished((): void => rmSync(this.folder, { recursive: true }));
  }

  /** Ends when the server has said where it listens. */
  get serverListens(): Promise<undefined> {
    return this.firstWords.promise;
  }

  override homeFolder(): string {
    return this.folder;
  }

  override serversOf(serverFile: string): Servers {
    // The server runs in the process of the test, which is there before, during and after it.
    return new ServerFinder(serverFile, (): boolean => true);
  }

  private get program(): Program {
    return {
      exit: (): void => undefined,
      now: (): number => 0,
      onSignal: (): void => undefined,
      report: (error: unknown): void => expect.unreachable(String(error)),
      say: (): void => this.firstWords.resolve(undefined),
      takeOver: (): void => undefined,
      warn: (): void => undefined,
    };
  }
}

test("a server that was started is found by the other commands and stopped by one of them", async (): Promise<void> => {
  const home = new TemporaryHome();

  const start: Promise<number> = runCommand(["start", "--port", "0"], home);
  await home.serverListens;
  const codes: number[] = [];
  for (const command of ["status", "start", "stop", "status"]) {
    codes.push(await runCommand([command], home));
  }

  expect(await start).toBe(0);
  expect(codes).toEqual([0, 1, 0, 1]);
  expect(home.lines).toEqual([
    [
      "say",
      expect.stringMatching(
        new RegExp(`^claude-lens runs on http://127\\.0\\.0\\.1:\\d+\n.* process ${process.pid}\n`),
      ),
    ],
    ["warn", expect.stringContaining("claude-lens already runs on http://127.0.0.1:")],
    ["warn", expect.stringContaining("It runs the build none, but the one on this disk is 0123456789ab.")],
    ["say", "claude-lens has stopped."],
    ["say", "claude-lens does not run."],
  ]);
  expect(home.runServer).toHaveBeenCalledOnce();
});
