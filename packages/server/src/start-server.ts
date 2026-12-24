import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { Configuration, createDataFolder } from "./configuration";
import { LockPatience, openDatabase, ServerLock } from "./database";
import { discloseError } from "./error-disclosure";
import { buildIdOf, createApplication, NodeHttpServer, readWebApp, WebApp, WebAppMissingError } from "./http-server";
import { ServerController } from "./http-server/server-controller";
import { WebAppController } from "./http-server/web-app/web-app-controller";
import { claudeModelCatalog, ModelCatalog } from "./pricing";
import { FiguresService, OverviewService } from "./sessions";
import { DatabaseCallRepository } from "./sessions/figures/database-call-repository";
import { DatabaseOverviewRepository } from "./sessions/overview/database-overview-repository";
import { OverviewController } from "./sessions/overview/overview-controller";
import { RunningSessionFiles } from "./transcripts";
import { SYSTEM_CLOCK } from "./transcripts/following/system-clock";
import { ServerHealth } from "@claude-lens/contract";

// The same from the source and from the build, because the two folders stand beside each other.
const WEB_APP_FOLDER: string = join(__dirname, "../../web/dist");
const GRACE_IN_MILLISECONDS = 2000;

/** What a start needs to know beside the configuration. */
export interface StartOptions {
  /** Is called when a page or the command line wants the server to stop. The server does not stop by itself. */
  requestStop: () => void;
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
   * Ends the server in order: first the requests, which get some milliseconds to finish, then the database, and the lock
   * last. A second call waits for the same end.
   */
  stop(grace?: number): Promise<void>;
}

/**
 * Starts the server: takes the lock on the data folder, then the port, and opens the database last. A start that fails
 * gives back what it has taken, and one that cannot get the lock or the port leaves the database alone.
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
        http.answerWith(
          createApplication({
            port: http.port,
            mounts: [
              { path: "/api", routes: new ServerController(health, options.requestStop).routes() },
              { path: "/api/sessions", routes: overviewOf(database, configuration, catalog).routes() },
            ],
            pages: new WebAppController(webApp).routes(),
            discloseError,
          }),
        );

        return runningServer(http, database, lock, warnings);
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

/** Connects what tells the pages about the sessions: the history, the prices and the files of the running sessions. */
function overviewOf(
  database: DatabaseSync,
  { claudeFolder }: Configuration,
  catalog: ModelCatalog,
): OverviewController {
  const figures = new FiguresService(new DatabaseCallRepository(database), catalog, (): Promise<void> =>
    SYSTEM_CLOCK.giveWay(),
  );

  return new OverviewController(
    new OverviewService({
      history: new DatabaseOverviewRepository(database),
      figures,
      running: new RunningSessionFiles(claudeFolder),
      catalog,
    }),
  );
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

function runningServer(
  http: NodeHttpServer,
  database: DatabaseSync,
  lock: ServerLock,
  warnings: string[],
): RunningServer {
  let end: Promise<void> | undefined;
  const endInOrder = async (grace: number): Promise<void> => {
    await http.stop(grace);
    database.close();
    lock.release();
  };

  return {
    address: http.address,
    warnings,
    stop: (grace: number = GRACE_IN_MILLISECONDS): Promise<void> => (end ??= endInOrder(grace)),
  };
}
