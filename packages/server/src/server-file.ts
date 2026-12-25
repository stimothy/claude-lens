import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { z } from "zod";

import { ServerFileError } from "./server-file-error";

const HIGHEST_PORT = 65535;
const SERVER_FILE: z.ZodType<ServerFile> = z.object({
  port: z.int().min(1).max(HIGHEST_PORT),
  // To the system, 0 and everything below it stand for a group of processes.
  processId: z.int32().positive(),
  startedAt: z.iso.datetime(),
});

/** What a server that runs writes into its data folder, so that a command finds it whatever its port is. */
export interface ServerFile {
  /** The port that it listens on. */
  port: number;
  /** The ID that the operating system gave its process. */
  processId: number;
  /** When it started, in the form of ISO 8601 and exactly as its health tells it. */
  startedAt: string;
}

/**
 * Writes where the server is found, over what an earlier one has left. Nobody ever reads half a file, because the new one
 * takes the place of the old one in one step. Only the server that holds the lock on the data folder may call this. When
 * it fails, the new one can be left, and {@link removeUnfinishedServerFile} removes it.
 *
 * @throws {@link ServerFileError} if the file cannot be written.
 */
export function writeServerFile(file: string, server: ServerFile): void {
  const newFile: string = unfinished(file);
  try {
    writeFileSync(newFile, `${JSON.stringify(server)}\n`);
    renameSync(newFile, file);
  } catch (error: unknown) {
    throw new ServerFileError(file, error);
  }
}

/**
 * Removes what a write that failed has left, if anything. The caller does this and not the write itself, because the
 * removal can fail too, and that must not hide why the write did.
 */
export function removeUnfinishedServerFile(file: string): void {
  rmSync(unfinished(file), { force: true });
}

/** Removes the file at the end of the server that wrote it. */
export function removeServerFile(file: string): void {
  rmSync(file, { force: true });
}

/**
 * Reads where a server is found, or gives `null` when there is no such file or it cannot be used. It says only what a
 * server has written once: that server may be gone, or its port and its process may belong to others by now.
 */
export function readServerFile(file: string): ServerFile | null {
  try {
    return SERVER_FILE.parse(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    // Whatever is wrong with the file, no server is found through it.
    return null;
  }
}

function unfinished(file: string): string {
  return `${file}.new`;
}
