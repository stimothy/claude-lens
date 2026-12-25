import { join } from "node:path";

import { buildIdOf, readWebApp, WebApp, WebAppMissingError } from "./http-server";

// The same from the source and from the build, because the two folders stand beside each other.
const WEB_APP_FOLDER: string = join(__dirname, "../../web/dist");

/** What a server would run if it were started now. */
export interface BuildOnDisk {
  /** The ID of the build, which the health of a server tells too, or `null` if this code runs from its source. */
  id: string | null;
  /** The web app, or `null` if there is no whole build of it. */
  webApp: WebApp | null;
  /** What the user should hear about it, in whole sentences. */
  warnings: string[];
}

/**
 * Reads what is built. The history is only kept while a server runs, so a missing web app is no reason not to start one.
 *
 * @param webAppFolder - The folder with the build of the web app, if it is not the one beside the code of the server.
 * @throws Any error that says something else than that the web app is missing.
 */
export function readBuildOnDisk(webAppFolder: string = WEB_APP_FOLDER): BuildOnDisk {
  const warnings: string[] = [];
  const webApp: WebApp | null = webAppOrWarning(webAppFolder, warnings);

  return { id: buildIdOf(__dirname, webApp?.files ?? new Map<string, never>()), webApp, warnings };
}

/** Tells the ID of the build on the disk, for comparing it with that of a server that runs. */
export function buildIdOnDisk(): string | null {
  return readBuildOnDisk().id;
}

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
