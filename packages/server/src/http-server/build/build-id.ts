import { createHash, Hash } from "node:crypto";
import { basename } from "node:path";

import { FileContent, readBuiltFiles } from "./built-files";

const BUILD_FOLDER = "dist";
const LENGTH_OF_ID = 12;

/** What every ID of a build looks like, so that whoever is told one can see that it is no other text. */
export const FORM_OF_ID = new RegExp(`^[0-9a-f]{${LENGTH_OF_ID}}$`);

/**
 * Works out an ID for what is built, from the names and the contents of its files. The version of a package stays the
 * same from build to build, so this tells whether a server runs the build that is on the disk now. It does not tell
 * which of two builds is newer.
 *
 * @param codeFolder - The folder of the server's own code, which is read.
 * @param webAppFiles - The files of the web app that the server shows, or none if it is not built.
 * @returns The ID, or `null` if the server runs from its source, as in a test.
 */
export function buildIdOf(codeFolder: string, webAppFiles: Map<string, FileContent>): string | null {
  if (basename(codeFolder) !== BUILD_FOLDER) {
    return null;
  }
  const hash: Hash = createHash("sha256");
  for (const files of [readBuiltFiles(codeFolder), webAppFiles]) {
    // The order in which a system lists its files says nothing about the build.
    for (const [path, content] of [...files].sort(byPath)) {
      hash.update(`${path}\n${content.length}\n`).update(content);
    }
    hash.update("\n");
  }

  return hash.digest("hex").slice(0, LENGTH_OF_ID);
}

function byPath([first]: [string, FileContent], [second]: [string, FileContent]): number {
  return first < second ? -1 : 1;
}
