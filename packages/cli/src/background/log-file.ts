import { appendFileSync, copyFileSync, existsSync, readFileSync, statSync, truncateSync } from "node:fs";

import { entryOf } from "./log-entry";
import { TextOutput } from "@claude-lens/server";

const MOST_BYTES = 1_048_576;
const ONLY_THE_USER = 0o600;

/** What stands in front of each entry. */
export interface EntrySource {
  /** Tells the time. */
  now: () => Date;
  /** The process that writes. */
  processId: number;
}

/**
 * The log of a server in the background. It takes the place of the terminal there, so what may be written is decided before
 * it gets here. It never holds more than 1 MB: before an entry would not fit any more, the log is kept as the one older
 * file, and begins anew.
 */
export class LogFile implements TextOutput {
  private readonly file: string;
  private readonly olderFile: string;
  private readonly source: EntrySource;

  /** Takes the place of the log. The time is that of the computer and the process this one, unless a test says otherwise. */
  constructor(file: string, source: EntrySource = { now: (): Date => new Date(), processId: process.pid }) {
    this.file = file;
    this.olderFile = `${file}.1`;
    this.source = source;
  }

  /** Never calls the listener, because a failed write is thrown at once. */
  on(): void {
    return;
  }

  /** Tells how many bytes the log holds, which is none when it is not there. */
  size(): number {
    return statSync(this.file, { throwIfNoEntry: false })?.size ?? 0;
  }

  /**
   * Writes one entry at the end of the log. The size of the file is looked at every time, because Node.js and a second
   * server that is just being started can write to it too.
   *
   * @throws `RangeError` if the entry is larger than a whole log.
   * @throws An error of the system if the log cannot be written.
   */
  write(text: string): void {
    const entry: Buffer = Buffer.from(entryOf(text, this.source.now(), this.source.processId));
    if (entry.length > MOST_BYTES) {
      throw new RangeError("The entry is larger than a whole log.");
    }
    if (this.size() + entry.length > MOST_BYTES) {
      // The file is copied and emptied, and not renamed, because the process also has it open as its output. What Node.js
      // writes there when it fails itself would otherwise land in the older one.
      copyFileSync(this.file, this.olderFile);
      truncateSync(this.file);
    }
    appendFileSync(this.file, entry, { mode: ONLY_THE_USER });
  }

  /**
   * Reads what a start has added since the log had a size. When the log has begun anew meanwhile, the older one holds the
   * beginning. A start never writes a whole log, so one that has begun anew is shorter than it was.
   */
  readFrom(size: number): string {
    const log: Buffer = contentOf(this.file);
    const added: Buffer[] = log.length < size ? [contentOf(this.olderFile).subarray(size), log] : [log.subarray(size)];

    return Buffer.concat(added).toString("utf8");
  }
}

function contentOf(file: string): Buffer {
  return existsSync(file) ? readFileSync(file) : Buffer.alloc(0);
}
