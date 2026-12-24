import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { ServerLock } from "./server-lock";

test("a lock that a server holds is refused to a second one, which first waits for three seconds", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  await takeUntilTheTestEnds(lockFile);
  let waited = 0;

  const second: Promise<ServerLock> = ServerLock.take(lockFile, {
    pause: (milliseconds: number): Promise<void> => {
      waited += milliseconds;

      return Promise.resolve();
    },
  });

  await expect(second).rejects.toMatchObject({
    name: "ServerAlreadyRunningError",
    message: "Another claude-lens server already runs and keeps its history in the same folder.",
  });
  expect(waited).toBe(3000);
});

test("a server that starts while another one stops gets the lock once it is free", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  const stopping: ServerLock = await ServerLock.take(lockFile);

  const next: ServerLock = await ServerLock.take(lockFile, {
    longestWait: 1000,
    pause: (): Promise<void> => {
      stopping.release();

      return Promise.resolve();
    },
  });
  onTestFinished((): void => next.release());

  await expect(ServerLock.take(lockFile, { longestWait: 0 })).rejects.toThrow("already runs");
});

test("the lock file stays empty and is left behind for the next server", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  const lock: ServerLock = await ServerLock.take(lockFile);

  lock.release();

  expect(statSync(lockFile).size).toBe(0);
  expect(existsSync(`${lockFile}-journal`)).toBe(false);
});

test("a lock that fails for another reason is not taken for a server that runs", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  mkdirSync(lockFile);

  await expect(ServerLock.take(lockFile)).rejects.toMatchObject({ code: "ERR_SQLITE_ERROR", errcode: 14 });
});

async function takeUntilTheTestEnds(lockFile: string): Promise<void> {
  const lock: ServerLock = await ServerLock.take(lockFile);
  onTestFinished((): void => lock.release());
}
