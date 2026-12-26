import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, onTestFinished, vi } from "vitest";

import { Configuration, readConfiguration } from "./configuration";
import { temporaryFolder } from "./configuration/temporary-folder.test-helper";
import { openDatabase, ServerLock } from "./database";
import { builtWebApp } from "./http-server/web-app/built-web-app.test-helper";
import { claudeModelCatalog } from "./pricing";
import { ApiCall, FactOwner, TranscriptSection } from "./sessions";
import { DatabaseSessionRepository } from "./sessions/database-session-repository";
import {
  aCall,
  anAgentFile,
  aProgress,
  aRecap,
  aSection,
  aStart,
  aTitle,
  aTurn,
  aWorktree,
  mainOf,
} from "./sessions/transcript-section.test-helper";
import { RunningServer, StartOptions, startServer } from "./start-server";

// Nearly as long as a test may take, because a busy machine can need more than the second that Vitest gives by itself.
const LONGEST_WAIT_IN_MILLISECONDS = 4500;

interface Closes {
  close: (this: DatabaseSync) => void;
}

/** Settings with a home folder of the running test and a port that the system chooses. */
export function configurationOfTheTest(): Configuration {
  return { ...readConfiguration(temporaryFolder()), port: 0 };
}

/** What a server is started with when nothing should go wrong: an error that it tells of fails the test. */
export function optionsOfTheTest(): StartOptions {
  return {
    requestStop: (): void => undefined,
    onFailure: (error: unknown): void => expect.unreachable(`The reading failed: ${String(error)}`),
    report: (error: unknown): void => expect.unreachable(`The server reported an error: ${String(error)}`),
    say: (message: string): void => expect.unreachable(`The server said something: ${message}`),
    webAppFolder: builtWebApp(),
    lockPatience: { longestWait: 0 },
  };
}

/** Starts a server that stops when the test ends. */
export async function startUntilTheTestEnds(
  configuration: Configuration,
  options: Partial<StartOptions> = {},
): Promise<RunningServer> {
  const server: RunningServer = await startServer(configuration, { ...optionsOfTheTest(), ...options });
  onTestFinished((): Promise<void> => server.stop());

  return server;
}

/** Checks that no server holds the data folder any more. */
export async function expectLockToBeFree({ lockFile }: Configuration): Promise<void> {
  const lock: ServerLock = await ServerLock.take(lockFile, { longestWait: 0 });
  lock.release();
}

/** Gives a list to which the file of every database that is closed from now on is added. */
export function filesThatAreClosed(): string[] {
  const files: string[] = [];
  beforeClosing((file: string): unknown => files.push(file));

  return files;
}

/** Calls the listener with the file of every database that is about to be closed from now on. */
export function beforeClosing(listener: (file: string) => void): void {
  const connections: Closes = DatabaseSync.prototype;
  const close: Closes["close"] = connections.close;
  vi.spyOn(DatabaseSync.prototype, "close").mockImplementation(function (this: DatabaseSync): void {
    listener(String(this.location()));
    close.call(this);
  });
}

/** Saves a session with everything that the history can hold, and gives it a marker if it runs. */
export function haveSession(configuration: Configuration, sessionId: string, { running }: { running: boolean }): void {
  const { claudeFolder }: Configuration = configuration;
  const owner: FactOwner = mainOf(sessionId);
  haveSection(configuration, {
    sessionId,
    starts: [aStart({ owner })],
    turns: [aTurn({ owner })],
    recaps: [aRecap({ owner, turn: null, rowUuid: `recap of ${sessionId}` })],
    calls: [aPricedCall(owner)],
    worktrees: [aWorktree({ sessionId })],
    titles: [aTitle({ sessionId })],
    progress: aProgress({ fileId: sessionId, path: `/made-up/${sessionId}.jsonl` }),
  });
  if (running) {
    mkdirSync(join(claudeFolder, "sessions"), { recursive: true });
    writeFileSync(join(claudeFolder, "sessions", `${process.pid}.json`), JSON.stringify({ sessionId }));
  }
}

/** Saves a section, and what the small file of an agent of its session says. */
export function haveSection({ dataFolder, databaseFile }: Configuration, changes: Partial<TranscriptSection>): void {
  mkdirSync(dataFolder, { recursive: true });
  const section: TranscriptSection = aSection(changes);
  const database: DatabaseSync = openDatabase(databaseFile);
  const repository = new DatabaseSessionRepository(database);
  repository.save(section);
  repository.saveAgentFiles([anAgentFile({ sessionId: section.sessionId })]);
  database.close();
}

/** Waits for something that a server does by itself, and fails when it does not come. */
export async function until(isSo: () => boolean | Promise<boolean>): Promise<void> {
  await vi.waitUntil(isSo, { timeout: LONGEST_WAIT_IN_MILLISECONDS });
}

/** A call whose BITE is 1,000, because it read nothing but 1,000 tokens that were not in the cache. */
function aPricedCall(owner: FactOwner): ApiCall {
  return aCall({
    owner,
    turn: null,
    messageId: `call of ${owner.sessionId}`,
    model: claudeModelCatalog().models[0]?.id ?? "",
    tokens: { uncachedInput: 1000, output: 0, fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0, cacheRead: 0 },
    serviceTier: "standard",
  });
}
