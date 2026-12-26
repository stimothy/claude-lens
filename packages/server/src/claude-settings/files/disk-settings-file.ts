import { constants, Stats } from "node:fs";
import { FileHandle, open } from "node:fs/promises";

import { isMissing } from "./is-missing";
import { SettingsFile, SettingsFileReading } from "./settings-file";

// Opens the file only to read it, and without waiting for a writer if a named pipe has taken its place. Unlike a
// transcript, it may be a link, because people keep their settings files elsewhere and link to them. Windows lacks the
// second flag. It is undefined there, which counts as zero.
const READING: number = constants.O_RDONLY | constants.O_NONBLOCK;
// A settings file has a few kilobytes. One that is this large is something else, and would hold up the server.
const LARGEST_FILE_IN_BYTES = 1_048_576;

/** The settings file as it lies on the disk. */
export class DiskSettingsFile implements SettingsFile {
  private readonly path: string;

  /** Takes the path of the file, which need not be there. */
  constructor(path: string) {
    this.path = path;
  }

  /** Reads the file, and tells anything but a file of a sensible size as unreadable. */
  async read(): Promise<SettingsFileReading> {
    let file: FileHandle | undefined;
    try {
      file = await open(this.path, READING);
      const stats: Stats = await file.stat();
      if (!stats.isFile() || stats.size > LARGEST_FILE_IN_BYTES) {
        return { state: "unreadable" };
      }

      return { state: "read", text: await file.readFile("utf8") };
    } catch (error: unknown) {
      return { state: isMissing(error) ? "missing" : "unreadable" };
    } finally {
      await file?.close();
    }
  }
}
