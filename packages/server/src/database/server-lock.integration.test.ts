import { chmodSync, existsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { ServerLock } from "./server-lock";

test("a lock that a server holds is refused to a second one, which first waits as long as it is told to", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  await takeUntilTheTestEnds(lockFile);
  let waited = 0;

  const second: Promise<ServerLock> = ServerLock.take(lockFile, {
    longestWait: 700,
    pause: (milliseconds: number): Promise<void> => {
      waited += milliseconds;

      return Promise.resolve();
    },
  });

  await expect(second).rejects.toMatchObject({
    name: "ServerAlreadyRunningError",
    message: "Another claude-lens server already runs and keeps its history in the same folder.",
  });
  expect(waited).toBe(700);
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

  const third: Promise<ServerLock> = ServerLock.take(lockFile, {
    pause: (): Promise<void> => Promise.reject(new Error("A start that is given no wait has waited.")),
  });
  await expect(third).rejects.toThrow("already runs");
});

test("the lock file stays empty and is left behind for the next server", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  const lock: ServerLock = await ServerLock.take(lockFile);

  lock.release();

  expect(statSync(lockFile).size).toBe(0);
  expect(existsSync(`${lockFile}-journal`)).toBe(false);
});

test("a damaged lock file is told as what it is, and not taken for a server that runs", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  writeFileSync(lockFile, "This is no database. ".repeat(100));

  await expect(ServerLock.take(lockFile)).rejects.toMatchObject({
    code: "ERR_SQLITE_ERROR",
    message: "file is not a database",
  });
});

test("a lock file that can only be read is refused, because it would lock nothing", async (): Promise<void> => {
  const lockFile: string = join(temporaryFolder(), "server.lock");
  writeFileSync(lockFile, "");
  chmodSync(lockFile, 0o400);

  await expect(ServerLock.take(lockFile)).rejects.toMatchObject({
    name: "LockFileReadOnlyError",
    message:
      "The file server.lock beside the history cannot be written to, so it would not keep a second server away. " +
      "Allow your user to write to it.",
  });
});

async function takeUntilTheTestEnds(lockFile: string): Promise<void> {
  const lock: ServerLock = await ServerLock.take(lockFile);
  onTestFinished((): void => lock.release());
}
