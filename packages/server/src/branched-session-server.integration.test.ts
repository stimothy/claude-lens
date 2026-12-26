import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, Mock, onTestFinished, test, vi } from "vitest";

import { Configuration } from "./configuration";
import { ErrorReport } from "./disclosure";
import { ServerClock } from "./server-clock.test-helper";
import { HistoryUnavailableError } from "./sessions";
import { watchTheProcess } from "./silent-process.test-helper";
import { RunningServer } from "./start-server";
import { configurationOfTheTest, startUntilTheTestEnds, until } from "./started-server.test-helper";
import {
  callRow,
  copiedInto,
  customTitleRow,
  derivedFromRow,
  MadeUpRow,
  promptRow,
  rowLine,
} from "./transcripts/rows/row-builders.test-helper";
import { ReadingState, SessionDetails } from "@claude-lens/contract";

const ORIGINAL = "session-original";
const BRANCH = "session-branch";
const BRANCH_OF_THE_BRANCH = "session-branch-of-the-branch";
const SECRET = "SECRET";

let clock: ServerClock;
let expectSilence: () => void;

beforeEach((): void => {
  clock = ServerClock.inPlaceOfTheSystemClock();
  expectSilence = watchTheProcess();
});

afterEach((): void => {
  expectSilence();
  vi.restoreAllMocks();
});

test("a branch names the session that it was branched from directly, with its title and nothing else of its text", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveTranscript(configuration, ORIGINAL, [aPrompt("1"), aCall("1"), customTitleRow({ customTitle: "Rolls" })]);
  haveTranscript(configuration, BRANCH, [
    ...[aPrompt("1"), aCall("1")].map((row: MadeUpRow): MadeUpRow => copyOf(ORIGINAL, row)),
    ...branchedFrom(ORIGINAL),
    aPrompt("2"),
    aCall("2"),
    aCall("3"),
  ]);
  haveTranscript(configuration, BRANCH_OF_THE_BRANCH, [
    ...[aPrompt("1"), aCall("1")].map((row: MadeUpRow): MadeUpRow => copyOf(ORIGINAL, row)),
    ...[aPrompt("2"), aCall("2"), aCall("3")].map((row: MadeUpRow): MadeUpRow => copyOf(BRANCH, row)),
    ...branchedFrom(BRANCH),
    aCall("4"),
  ]);
  const server: RunningServer = await startAndReadAll(configuration);

  const texts: string[] = await Promise.all(
    [ORIGINAL, BRANCH, BRANCH_OF_THE_BRANCH].map((id: string): Promise<string> => detailsOf(server, id)),
  );

  const [original, branch, branchOfTheBranch]: SessionDetails[] = texts.map(parsed);
  expect(original).toMatchObject({ calls: 1, branchedFrom: null });
  expect(branch).toMatchObject({ calls: 2, branchedFrom: { id: ORIGINAL, title: "Rolls", isInHistory: true } });
  expect(branchOfTheBranch).toMatchObject({ calls: 1, branchedFrom: { id: BRANCH, title: null, isInHistory: true } });
  expect(texts.join("\n")).not.toContain(SECRET);
});

test("a branch whose original is not in the history names it by its ID, and with its title once it was read", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveTranscript(configuration, BRANCH, [...branchedFrom(ORIGINAL), aPrompt("2"), aCall("2")]);
  const server: RunningServer = await startAndReadAll(configuration);

  const before: SessionDetails = parsed(await detailsOf(server, BRANCH));
  const unknown: Response = await fetch(`${server.address}/api/sessions/${ORIGINAL}`);
  haveTranscript(configuration, ORIGINAL, [aPrompt("1"), aCall("1"), customTitleRow({ customTitle: "Rolls" })]);
  // Only a sweep finds the new file on a platform that is not watched, so the clock of the server has to go on.
  await clock.passUntil(async (): Promise<boolean> => (await fetch(`${server.address}/api/sessions/${ORIGINAL}`)).ok);
  const after: SessionDetails = parsed(await detailsOf(server, BRANCH));

  expect(before.branchedFrom).toEqual({ id: ORIGINAL, title: null, isInHistory: false });
  expect([unknown.status, await unknown.json()]).toEqual([404, { error: "not-found" }]);
  expect(after.branchedFrom).toEqual({ id: ORIGINAL, title: "Rolls", isInHistory: true });
  expect([before.calls, after.calls]).toEqual([1, 1]);
});

test("a session that names itself after a compaction is no branch, and a branch stays one after its own", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveTranscript(configuration, ORIGINAL, [aPrompt("1"), aCall("1"), compacted(ORIGINAL)]);
  haveTranscript(configuration, BRANCH, [...branchedFrom(ORIGINAL), aCall("2"), compacted(BRANCH)]);
  const server: RunningServer = await startAndReadAll(configuration);

  const original: SessionDetails = parsed(await detailsOf(server, ORIGINAL));
  const branch: SessionDetails = parsed(await detailsOf(server, BRANCH));

  expect(original.branchedFrom).toBeNull();
  expect(branch.branchedFrom).toMatchObject({ id: ORIGINAL });
});

test("a branch whose origins cannot be read is refused, and neither the answer nor the log quotes anything", async (): Promise<void> => {
  const configuration: Configuration = configurationOfTheTest();
  haveTranscript(configuration, BRANCH, [...branchedFrom(ORIGINAL), aPrompt("2"), aCall("2")]);
  const report: Mock<ErrorReport> = vi.fn();
  const server: RunningServer = await startAndReadAll(configuration, report);
  const other = new DatabaseSync(configuration.databaseFile);
  onTestFinished((): void => other.close());

  other.exec("ALTER TABLE session_origin RENAME TO lost");
  const refused: Response = await fetch(`${server.address}/api/sessions/${BRANCH}`);

  expect([refused.status, await refused.json()]).toEqual([503, { error: "history-unavailable" }]);
  expect(report.mock.calls).toEqual([[expect.any(HistoryUnavailableError)]]);
  expect(String(report.mock.calls)).not.toMatch(/session_origin|SECRET|session-/);
});

async function startAndReadAll(configuration: Configuration, report?: ErrorReport): Promise<RunningServer> {
  const server: RunningServer = await startUntilTheTestEnds(configuration, report === undefined ? {} : { report });
  await until(async (): Promise<boolean> => {
    const reading: Response = await fetch(`${server.address}/api/reading`);

    return ((await reading.json()) as ReadingState).activity === "following";
  });

  return server;
}

async function detailsOf({ address }: RunningServer, sessionId: string): Promise<string> {
  return (await fetch(`${address}/api/sessions/${sessionId}`)).text();
}

function parsed(text: string): SessionDetails {
  return JSON.parse(text) as SessionDetails;
}

/** Writes the transcript of a session. A copied row has its session already, and every other one gets it here. */
function haveTranscript({ claudeFolder }: Configuration, sessionId: string, rows: MadeUpRow[]): void {
  const folder: string = join(claudeFolder, "projects", "bakery");
  mkdirSync(folder, { recursive: true });
  const lines: string[] = rows.map((row: MadeUpRow): string => `${rowLine({ ...row, sessionId })}\n`);
  writeFileSync(join(folder, `${sessionId}.jsonl`), lines.join(""));
}

/** The two rows with which Claude Code says in a branch what it was made of. */
function branchedFrom(id: string): MadeUpRow[] {
  const named = (via: string): MadeUpRow => ({ id, type: "claude_code_session", via });

  return [
    derivedFromRow({ sessions: [named("branch")] }),
    derivedFromRow({ sessions: [named("branch"), named("fork")] }),
  ];
}

/** The row with which Claude Code names a session as its own origin after a compaction. */
function compacted(id: string): MadeUpRow {
  return derivedFromRow({ sessions: [{ id, type: "claude_code_session", via: "compact" }] });
}

function aPrompt(name: string): MadeUpRow {
  return promptRow({ uuid: `prompt ${name}`, message: { role: "user", content: `${SECRET} prompt ${name}` } });
}

function aCall(name: string): MadeUpRow {
  return callRow({ row: { uuid: `row ${name}` }, message: { id: `message ${name}` } });
}

/** A row as a branch holds it that was made of the given session. */
function copyOf(sessionId: string, row: MadeUpRow): MadeUpRow {
  return copiedInto(BRANCH, { ...row, sessionId });
}
