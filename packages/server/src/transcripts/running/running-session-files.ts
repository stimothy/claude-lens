import { Stats } from "node:fs";
import { lstat, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

import { RunningSessions, RunningSessionsReading } from "../../sessions";
import { CAUTIOUS_READING } from "../cautious-reading";
import { LocalComputer, SystemComputer } from "./local-computer";

const MARKER_FOLDER = "sessions";
// The folder also holds files with another ending, which are no markers and can hold a key.
const MARKER_NAME = /^(?<processId>\d+)\.json$/;
// The system numbers its processes from 1 on and below this. To a signal, 0 and many a greater number mean something else.
const PROCESS_ID_LIMIT: number = 2 ** 31;
// A marker has less than one kilobyte.
const LARGEST_MARKER_IN_BYTES = 65_536;

// Every other field stays unread.
const MARKER: z.ZodType<{ sessionId: string }> = z.object({ sessionId: z.string().min(1) });

/** What one marker says: the session that runs, that none does, or that this cannot be told. */
type MarkerReading = { sessionId: string } | "gone" | "unreadable";

/**
 * Tells which sessions run, from the files that Claude Code writes for them.
 *
 * Each program that runs a session has a marker in the folder `sessions`: a file that is named after the number of its
 * process and holds the ID of the session. A program that ends in order removes its marker, and one that crashes leaves it
 * behind, so a marker counts only while its process lives.
 */
export class RunningSessionFiles implements RunningSessions {
  private readonly folder: string;
  private readonly computer: LocalComputer;

  /** Takes the folder in which Claude Code keeps its files. A test can put another computer in the place of the real one. */
  constructor(claudeFolder: string, computer: LocalComputer = new SystemComputer()) {
    this.folder = join(claudeFolder, MARKER_FOLDER);
    this.computer = computer;
  }

  /** Reads every marker anew, because nothing says when one has changed. */
  async now(): Promise<RunningSessionsReading> {
    let names: string[];
    try {
      names = await readdir(this.folder);
    } catch (error: unknown) {
      // Claude Code makes the folder when it first runs a session.
      return { sessionIds: new Set(), isComplete: isGone(error) };
    }

    const sessionIds = new Set<string>();
    let isComplete = true;
    for (const name of names) {
      const reading: MarkerReading = await this.readMarker(name);
      if (reading === "unreadable") {
        isComplete = false;
      } else if (reading !== "gone") {
        sessionIds.add(reading.sessionId);
      }
    }

    return { sessionIds, isComplete };
  }

  private async readMarker(name: string): Promise<MarkerReading> {
    const processId: number = Number(MARKER_NAME.exec(name)?.groups?.processId ?? 0);
    if (processId === 0 || processId >= PROCESS_ID_LIMIT || !this.computer.isAlive(processId)) {
      return "gone";
    }
    const path: string = join(this.folder, name);
    const reading: MarkerReading = await this.readOnce(path);

    // Claude Code may be writing it at this moment, which takes no time.
    return reading === "unreadable" ? this.readOnce(path) : reading;
  }

  private async readOnce(path: string): Promise<MarkerReading> {
    try {
      const stats: Stats = await lstat(path);
      // The numbers of the processes begin anew with each start of the computer, so an older marker names another process.
      if (stats.mtimeMs < this.computer.startedAt()) {
        return "gone";
      }
      if (!stats.isFile() || stats.size > LARGEST_MARKER_IN_BYTES) {
        return "unreadable";
      }

      return MARKER.parse(JSON.parse(await readFile(path, { encoding: "utf8", flag: CAUTIOUS_READING })));
    } catch (error: unknown) {
      return isGone(error) ? "gone" : "unreadable";
    }
  }
}

function isGone(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
