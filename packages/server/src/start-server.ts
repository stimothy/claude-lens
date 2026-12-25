import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { Configuration, createDataFolder } from "./configuration";
import { LockPatience, openDatabase, ServerLock } from "./database";
import { ErrorReport } from "./disclosure";
import { discloseError } from "./error-disclosure";
import {
  buildIdOf,
  createApplication,
  Mount,
  NodeHttpServer,
  readWebApp,
  WebApp,
  WebAppMissingError,
} from "./http-server";
import { ServerController } from "./http-server/server-controller";
import { WebAppController } from "./http-server/web-app/web-app-controller";
import { IngestionService } from "./ingestion";
import { ReadingController } from "./ingestion/status/reading-controller";
import { EventHub } from "./live";
import { EventController } from "./live/event-controller";
import { claudeModelCatalog, ModelCatalog } from "./pricing";
import { FiguresService, OverviewService, RunningSessions, SessionService } from "./sessions";
import { DatabaseSessionRepository } from "./sessions/database-session-repository";
import { DatabaseCallRepository } from "./sessions/figures/database-call-repository";
import { DatabaseOverviewRepository } from "./sessions/overview/database-overview-repository";
import { OverviewController } from "./sessions/overview/overview-controller";
import { RunningSessionFiles } from "./transcripts";
import { NodeTranscriptFiles } from "./transcripts/following/files/node-transcript-files";
import { SYSTEM_CLOCK } from "./transcripts/following/system-clock";
import { ServerHealth } from "@claude-lens/contract";

// The same from the source and from the build, because the two folders stand beside each other.
const WEB_APP_FOLDER: string = join(__dirname, "../../web/dist");
// Where Claude Code keeps the transcripts, in its own folder.
const TRANSCRIPT_FOLDER = "projects";
const GRACE_IN_MILLISECONDS = 2000;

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
  /** Ends the start before its next step when it is aborted. */
  signal?: AbortSignal;
  /** The folder with the build of the web app, if it is not the one beside the code of the server. */
  webAppFolder?: string;
  /** How to wait for a server that still runs with the same data folder. */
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
   * some milliseconds, waits for the reading, and closes the database. The lock comes last. A second call waits for the same
   * end.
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
 * Starts the server: takes the lock on the data folder, then the port, opens the database, starts to read the transcripts
 * and answers requests last. It does not wait for the reading, and nothing about the transcripts can fail the start. A
 * start that fails gives back what it has taken, and one that cannot get the lock or the port leaves the database alone.
 *
 * @throws `ServerAlreadyRunningError`, `LockFileReadOnlyError`, `PortTakenError`, `DatabaseNewerThanCodeError` or
 * `MigrationError`, each with a message for the user, and the reason of the signal if that ends the start.
 * @throws An error of SQLite if a table of the database is not as the code knows it.
 * @throws `InvalidModelCatalogError` if the prices that ship with the tool break a rule of their file.
 */
export async function startServer(configuration: Configuration, options: StartOptions): Promise<RunningServer> {
  const startedAt: string = new Date().toISOString();
  const warnings: string[] = [...configuration.warnings];
  const webApp: WebApp | null = webAppOrWarning(options.webAppFolder ?? WEB_APP_FOLDER, warnings);
  const health: ServerHealth = {
    name: "claude-lens",
    build: buildIdOf(__dirname, webApp?.files ?? new Map<string, never>()),
    startedAt,
    processId: process.pid,
    webApp: webApp === null ? "missing" : "ready",
  };
  const catalog: ModelCatalog = claudeModelCatalog();

  createDataFolder(configuration.dataFolder);
  const lock: ServerLock = await ServerLock.take(configuration.lockFile, options.lockPatience);
  try {
    options.signal?.throwIfAborted();
    const http: NodeHttpServer = await NodeHttpServer.listen(configuration.port);
    try {
      options.signal?.throwIfAborted();
      const database: DatabaseSync = openDatabase(configuration.databaseFile);
      try {
        const topics: HistoryTopics = connectHistory(database, configuration, catalog, options.report);
        const reading: Promise<void> = topics.ingestion.run().catch(options.onFailure);
        try {
          options.signal?.throwIfAborted();
          http.answerWith(
            createApplication({
              port: http.port,
              mounts: [
                { path: "/api", routes: new ServerController(health, options.requestStop).routes() },
                ...topics.mounts,
              ],
              pages: new WebAppController(webApp).routes(),
              report: options.report,
            }),
          );

          return {
            address: http.address,
            warnings,
            stop: stopOnce(async (grace: number): Promise<void> => {
              topics.ingestion.stop();
              topics.events.close();
              await http.stop(grace);
              await reading;
              database.close();
              lock.release();
            }),
          };
        } catch (error: unknown) {
          topics.ingestion.stop();
          await reading;

          throw error;
        }
      } catch (error: unknown) {
        database.close();

        throw error;
      }
    } catch (error: unknown) {
      await http.stop(0);

      throw error;
    }
  } catch (error: unknown) {
    lock.release();

    throw error;
  }
}

/**
 * Connects the topics that share the history. The figures are remembered in one place, because each saving has to drop those
 * of its sessions.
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
  const running: RunningSessions = new RunningSessionFiles(claudeFolder);
  const events = new EventHub({ clock: SYSTEM_CLOCK, running, report });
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
    running,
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

/**
 * Reads the web app, or adds a warning. The history is only kept while the server runs, so a missing web app is no reason
 * not to start.
 *
 * @throws Any error that says something else than that the web app is missing.
 */
function webAppOrWarning(folder: string, warnings: string[]): WebApp | null {
  try {
    return readWebApp(folder);
  } catch (error: unknown) {
    if (!(error instanceof WebAppMissingError)) {
      throw error;
    }
    warnings.push(error.message);

    return null;
  }
}

/** Makes of the end of the server one that happens once, however often it is asked for. */
function stopOnce(end: (grace: number) => Promise<void>): RunningServer["stop"] {
  let ending: Promise<void> | undefined;

  return (grace: number = GRACE_IN_MILLISECONDS): Promise<void> => (ending ??= end(grace));
}
