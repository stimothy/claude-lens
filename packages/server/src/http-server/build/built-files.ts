import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The content of a file. */
export type FileContent = Uint8Array<ArrayBuffer>;

/**
 * Reads every file below a folder, by its path from there, such as `/assets/index.css` on every system.
 *
 * A link is left out, because it can lead anywhere. That is why this goes through the folders itself: `readdir` follows a
 * link to a folder when it is asked to go through all of them.
 */
export function readBuiltFiles(folder: string, pathOfFolder: string = ""): Map<string, FileContent> {
  const files = new Map<string, FileContent>();
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = `${pathOfFolder}/${entry.name}`;
    if (entry.isDirectory()) {
      readBuiltFiles(join(folder, entry.name), path).forEach((content: FileContent, file: string): void => {
        files.set(file, content);
      });
    } else if (entry.isFile()) {
      files.set(path, new Uint8Array(readFileSync(join(folder, entry.name))));
    }
  }

  return files;
}
