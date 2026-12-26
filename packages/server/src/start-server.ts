import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { BuildOnDisk, readBuildOnDisk } from "./build-on-disk";
import { SettingsService } from "./claude-settings";
import { DiskHistoryFiles } from "./claude-settings/files/disk-history-files";
import { DiskSettingsFile } from "./claude-settings/files/disk-settings-file";
import { SettingsController } from "./claude-settings/settings-controller";
import { Configuration, createDataFolder } from "./configuration";
import { LockPatience, openDatabase, ServerLock } from "./database";
import { ErrorReport } from "./disclosure";
import { discloseError } from "./error-disclosure";
import { createApplication, Mount, NodeHttpServer } from "./http-server";
import { ServerController } from "./http-server/server-controller";
import { WebAppController } from "./http-server/web-app/web-app-controller";
import { IngestionService } from "./ingestion";
import { ReadingController } from "./ingestion/status/reading-controller";
import { EventHub } from "./live";
import { EventController } from "./live/event-controller";
import { claudeModelCatalog, ModelCatalog } from "./pricing";
import { removeServerFile, removeUnfinishedServerFile, writeServerFile } from "./server-file";
import { FiguresService, OverviewService, SessionService } from "./sessions";
import { DatabaseSessionRepository } from "./sessions/database-session-repository";
import { DatabaseCallRepository } from "./sessions/figures/ledger/database-call-repository";
import { DatabaseOverviewRepository } from "./sessions/overview/database-overview-repository";
import { OverviewController } from "./sessions/overview/overview-controller";
import { RunningSessionFiles } from "./transcripts";
import { NodeTranscriptFiles } from "./transcripts/following/files/node-transcript-files";
import { SYSTEM_CLOCK } from "./transcripts/following/system-clock";
import { ServerHealth } from "@claude-lens/contract";

// Where Claude Code keeps the transcripts and the settings of the user, in its own folder.
const TRANSCRIPT_FOLDER = "projects";
const SETTINGS_FILE = "settings.json";
const GRACE_IN_MILLISECONDS = 2000;
// Longer than a server that stops gives its open requests, so that a server can be started while another one stops.
const LONGEST_WAIT_FOR_LOCK_IN_MILLISECONDS: number = GRACE_IN_MILLISECONDS + 1000;

/** What a start needs to know beside the configuration. */
export interface StartOptions {
  /** Is called when a page or the command line wants the server to stop. The server does not stop by itself. */
  requestStop: () => void;
  /**
   * Is called when the reading of the transcripts ends by an error, which only a mistake in the code brings about. The
   * server still answers then, and does not stop by itself.
   */
  onFailure: (error: unknown) => void;
  /** Writes an error to the log that the server goes on after, such as one of a route. */
  report: ErrorReport;
  /** Tells the person who started the server something that is no warning, in the server's own words. */
  say: (message: string) => void;
  /** Ends the start before its next step when it is aborted. */
  signal?: AbortSignal;
  /** The folder with the build of the web app, if it is not the one beside the code of the server. */
  webAppFolder?: string;
  /** How to wait for a server that still runs with the same data folder, if not as long as one needs to stop. */
  lockPatience?: Partial<LockPatience>;
}

/** A server that answers requests. */
export interface RunningServer {
  /** Where a browser on this computer finds it. */
  address: string;
  /** What the user should hear although the server runs, in whole sentences. */
  warnings: string[];
  /**
   * Ends the server in order: tells the reading to stop and ends the streams of events, then lets the requests finish for
   * some milliseconds, waits for the reading, closes the database and removes the file that says where the server is found.
   * The lock comes last. A second call waits for the same end.
   */
  stop(grace?: number): Promise<void>;
}

/** What reads the history, writes it, or tells of it. */
interface HistoryTopics {
  ingestion: IngestionService;
  events: EventHub;
  mounts: Mount[];
}

/**
 * Starts the server: takes the lock on the data folder, then the port, writes where it is found, opens the database, starts
 * to read the transcripts and answers requests last. When the tables of the database have to change, it copies the database
 * first and says where the copy is. It does not wait for the reading, and nothing about the transcripts can fail the start.
 * A start that fails gives back what it has taken, and one that cannot get the lock or the port leaves the database alone,
 * and also the file of the server that has them.
 *
 * @throws `ServerAlreadyRunningError`, `LockFileReadOnlyError`, `PortTakenError`, `ServerFileError`,
 * `DatabaseNewerThanCodeError`, `BackupError` or `MigrationError`, each with a message for the user, and the reason of the
 * signal if that ends the start.
 * @throws An error of SQLite if a table of the database is not as the code knows it.
 * @throws `InvalidModelCatalogError` if the prices that ship with the tool break a rule of their file.
 */
export async function startServer(configuration: Configuration, options: StartOptions): Promise<RunningServer> {
  const startedAt: string = new Date().toISOString();
  const { id: build, webApp, warnings: buildWarnings }: BuildOnDisk = readBuildOnDisk(options.webAppFolder);
  const health: ServerHealth = {
    name: "claude-lens",
    build,
    startedAt,
    processId: process.pid,
    webApp: webApp === null ? "missing" : "ready",
  };
  const catalog: ModelCatalog = claudeModelCatalog();

  createDataFolder(configuration.dataFolder);
  const lock: ServerLock = await ServerLock.take(configuration.lockFile, {
    longestWait: LONGEST_WAIT_FOR_LOCK_IN_MILLISECONDS,
    ...options.lockPatience,
  });
  // What gives back each thing that the start has taken, the first one first.
  const givesBack: (() => unknown)[] = [(): void => lock.release()];
  try {
    options.signal?.throwIfAborted();
    const http: NodeHttpServer = await NodeHttpServer.listen(configuration.port);
    givesBack.push((): Promise<void> => http.stop(0));
    options.signal?.throwIfAborted();
    givesBack.push((): void => removeUnfinishedServerFile(configuration.serverFile));
    writeServerFile(configuration.serverFile, { port: http.port, processId: health.processId, startedAt });
    givesBack.push((): void => removeServerFile(configuration.serverFile));
    const database: DatabaseSync = openDatabase(configuration.databaseFile, {
      backup: {
        folder: configuration.backupFolder,
        time: new Date(),
        onKept: (file: string): void => options.say(hasKeptCopy(file)),
        report: options.report,
      },
    });
    givesBack.push((): void => database.close());
    const topics: HistoryTopics = connectHistory(database, configuration, catalog, options.report);
    const reading: Promise<void> = topics.ingestion.run().catch(options.onFailure);
    givesBack.push((): Promise<void> => {
      topics.ingestion.stop();

      return reading;
    });
    options.signal?.throwIfAborted();
    http.answerWith(
      createApplication({
        port: http.port,
        mounts: [
          { path: "/api", routes: new ServerController(health, options.requestStop).routes() },
          ...topics.mounts,
          { path: "/api/settings", routes: settingsController(configuration, catalog).routes() },
        ],
        pages: new WebAppController(webApp).routes(),
        report: options.report,
      }),
    );

    return {
      address: http.address,
      warnings: [...configuration.warnings, ...buildWarnings],
      stop: stopOnce(async (grace: number): Promise<void> => {
        topics.ingestion.stop();
        topics.events.close();
        await http.stop(grace);
        await reading;
        database.close();
        // The next server writes a file of its own once it has the lock, so this one has to be gone before that.
        removeServerFile(configuration.serverFile);
        lock.release();
      }),
    };
  } catch (error: unknown) {
    await giveBackAll(givesBack.toReversed(), options.report);

    throw error;
  }
}

/** The line that a server writes once it has changed the tables of the history. */
function hasKeptCopy(file: string): string {
  return `claude-lens has brought its history up to date, and keeps a copy from before in ${file}`;
}

/**
 * Connects the topics that share the history. All of them have the same service for the figures, because that one remembers
 * them and each saving has to tell it what has changed.
 */
function connectHistory(
  database: DatabaseSync,
  { claudeFolder }: Configuration,
  catalog: ModelCatalog,
  report: ErrorReport,
): HistoryTopics {
  const figures = new FiguresService(new DatabaseCallRepository(database), catalog, (): Promise<void> =>
    SYSTEM_CLOCK.giveWay(),
  );
  const events = new EventHub({ clock: SYSTEM_CLOCK, running: new RunningSessionFiles(claudeFolder), report });
  const ingestion = new IngestionService({
    files: new NodeTranscriptFiles(join(claudeFolder, TRANSCRIPT_FOLDER), process.platform),
    clock: SYSTEM_CLOCK,
    history: new SessionService(new DatabaseSessionRepository(database), figures),
    discloseError,
    onSessionsChanged: (sessionIds: string[]): void => events.tellOfSessions(sessionIds),
    onStatusChanged: (): void => events.tellOfReading(),
  });
  const overview = new OverviewService({
    history: new DatabaseOverviewRepository(database),
    figures,
    running: events.running,
    catalog,
    incompleteSessions: (): ReadonlySet<string> => ingestion.incompleteSessions(),
  });

  return {
    ingestion,
    events,
    mounts: [
      { path: "/api/sessions", routes: new OverviewController(overview, report).routes() },
      { path: "/api/reading", routes: new ReadingController(ingestion).routes() },
      { path: "/api/events", routes: new EventController(events).routes() },
    ],
  };
}

/** Connects what tells of the settings of Claude Code and of the files of the history. It needs no database. */
function settingsController({ claudeFolder, databaseFile }: Configuration, catalog: ModelCatalog): SettingsController {
  return new SettingsController(
    new SettingsService({
      settingsFile: new DiskSettingsFile(join(claudeFolder, SETTINGS_FILE)),
      historyFiles: new DiskHistoryFiles(databaseFile),
      catalog,
    }),
  );
}

/**
 * Gives back everything that a start which failed has taken. An error on the way is only reported and holds up nothing,
 * because the user has to hear why the start failed.
 */
async function giveBackAll(steps: (() => unknown)[], report: ErrorReport): Promise<void> {
  for (const step of steps) {
    try {
      await step();
    } catch (error: unknown) {
      report(error);
    }
  }
}

/** Makes of the end of the server one that happens once, however often it is asked for. */
function stopOnce(end: (grace: number) => Promise<void>): RunningServer["stop"] {
  let ending: Promise<void> | undefined;

  return (grace: number = GRACE_IN_MILLISECONDS): Promise<void> => (ending ??= end(grace));
}
