import { BigIntStats, constants, Dirent, watch } from "node:fs";
import { FileHandle, lstat, open, readdir } from "node:fs/promises";
import { join } from "node:path";

import { FilePart, FileState, FileWatch, TranscriptFiles, TranscriptListing } from "./transcript-files";
import { FollowedFile, followedFileAt, isNamedLikeTranscript, mayLeadToTranscripts } from "./transcript-path";
import { UnfollowedPathError } from "./unfollowed-path-error";
import { UnreadablePathError } from "./unreadable-path-error";

const ROOT = ".";
// Only here does Node.js have the system watch a whole tree. Elsewhere it would walk through the tree while everything else
// waits, and take one watch for every file from a limited number that Claude Code needs too.
const WATCHED_PLATFORM: NodeJS.Platform = "darwin";
// Opens a file only to read it, not at all if a link has taken its place, and without waiting for a writer if a named pipe
// has. Windows lacks the last two flags. They are undefined there, which counts as zero.
const CAUTIOUS_READING: number = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
// What the system answers when a path is no longer what it was a moment ago, which is ordinary in a folder that is used.
const GONE: ReadonlySet<string> = new Set(["ENOENT", "ENOTDIR", "ELOOP"]);

/** The part of the `watch` of Node.js that is used, so that a test can put another one in its place. */
export type WatchFolder = (
  folder: string,
  options: { recursive: true },
  onEvent: (event: string, path: string | null) => void,
) => WatchedFolder;

/** The part of the watcher of Node.js that is used. */
export interface WatchedFolder {
  /** Calls back when the watch fails, after it has started. */
  on(event: "error", onError: (error: Error) => void): unknown;
  /** Ends the watch. */
  close(): void;
}

/**
 * Reads the transcripts from the disk, through the file system of Node.js.
 *
 * It does not follow a link that it finds below the folder of all projects: it looks at each folder on the way right before
 * it lists a folder or reads a file, and also at the file. A link that is put there between this look and the access is
 * followed all the same, because Node.js cannot open a path relative to a folder that is already open. Only for the file
 * itself does the system close this gap, and not on Windows, which has no flag for it.
 */
export class NodeTranscriptFiles implements TranscriptFiles {
  private readonly root: string;
  private readonly platform: NodeJS.Platform;
  private readonly watchFolder: WatchFolder;
  private readonly openFlags: number;

  /**
   * Takes the folder of all projects, which may itself be a link, and the platform that the server runs on. The other two
   * are there for tests, which stand in for the watch of the system or for one that lacks a flag.
   */
  constructor(
    root: string,
    platform: NodeJS.Platform,
    watchFolder: WatchFolder = watch,
    openFlags: number = CAUTIOUS_READING,
  ) {
    this.root = root;
    this.platform = platform;
    this.watchFolder = watchFolder;
    this.openFlags = openFlags;
  }

  /** Walks through the folders that can hold transcripts, one after the other, and opens no file. */
  async list(): Promise<TranscriptListing> {
    const listing: TranscriptListing = { files: [], problems: [] };
    await this.listFolder(ROOT, listing);

    return listing;
  }

  /**
   * Opens the file for this one read, so that no file is held open between two looks.
   *
   * @throws {@link UnreadablePathError} if the file is there and cannot be read.
   * @throws {@link UnfollowedPathError} if a link was found on the way, or if what was opened is no file.
   */
  async read(path: string, from: number, length: number): Promise<FilePart | null> {
    return unlessGone(async (): Promise<FilePart> => {
      const link: string | null = await this.linkOnTheWayTo(path);
      if (link !== null) {
        throw new UnfollowedPathError(link, "symbolicLink");
      }

      const handle: FileHandle = await open(join(this.root, path), this.openFlags);
      try {
        const stats: BigIntStats = await handle.stat({ bigint: true });
        if (!stats.isFile()) {
          throw new UnfollowedPathError(path, "notAFile");
        }
        const state: FileState = stateFrom(stats);
        const bytes: Buffer = await readBytes(handle, from, Math.min(length, Math.max(0, state.size - from)));

        return { state, bytes };
      } finally {
        await handle.close();
      }
    });
  }

  /**
   * Watches the whole tree on macOS, and nothing on any other platform. An event about a file that lies among the
   * transcripts of agents or beside their folder, and that is not followed, is no hint.
   *
   * @throws {@link UnreadablePathError} if the folder is missing or cannot be watched.
   */
  watch(onHint: (path: string | null) => void, onFailure: (error: UnreadablePathError) => void): FileWatch | null {
    if (this.platform !== WATCHED_PLATFORM) {
      return null;
    }

    try {
      const watched: WatchedFolder = this.watchFolder(
        this.root,
        { recursive: true },
        (_event: string, path: string | null): void => {
          if (path === null || isWorthALook(path)) {
            onHint(path);
          }
        },
      );
      watched.on("error", (error: Error): void => onFailure(new UnreadablePathError(codeOf(error), { cause: error })));

      return watched;
    } catch (error: unknown) {
      throw new UnreadablePathError(codeOf(error), { cause: error });
    }
  }

  private async listFolder(folder: string, listing: TranscriptListing): Promise<void> {
    let entries: Dirent[];
    try {
      // The folder was no link when it was found, but that was a moment ago.
      const link: string | null = folder === ROOT ? null : await this.linkOnTheWayTo(folder);
      if (link !== null) {
        listing.problems.push({ path: link, reason: "symbolicLink", code: null });

        return;
      }
      entries = await readdir(join(this.root, folder), { withFileTypes: true });
    } catch (error: unknown) {
      const code: string = codeOf(error);
      // Only the folder of all projects is expected to be there. Any other one was just listed and may be gone again.
      if (folder === ROOT || !GONE.has(code)) {
        listing.problems.push({ path: folder, reason: "unreadableFolder", code });
      }

      return;
    }

    for (const entry of entries) {
      await this.listEntry(folder === ROOT ? entry.name : `${folder}/${entry.name}`, entry, listing);
    }
  }

  /** Finds the first link among the folders that lead from the folder of all projects to a path, and at the path itself. */
  private async linkOnTheWayTo(path: string): Promise<string | null> {
    let place = "";
    for (const name of path.split("/")) {
      place = place === "" ? name : `${place}/${name}`;
      if ((await lstat(join(this.root, place))).isSymbolicLink()) {
        return place;
      }
    }

    return null;
  }

  private async listEntry(path: string, entry: Dirent, listing: TranscriptListing): Promise<void> {
    if (entry.isSymbolicLink()) {
      if (mayLeadToTranscripts(path) || isNamedLikeTranscript(path)) {
        listing.problems.push({ path, reason: "symbolicLink", code: null });
      }
    } else if (entry.isDirectory()) {
      if (mayLeadToTranscripts(path)) {
        await this.listFolder(path, listing);
      }
    } else if (entry.isFile()) {
      await this.listFile(path, listing);
    }
  }

  private async listFile(path: string, listing: TranscriptListing): Promise<void> {
    const file: FollowedFile | null = followedFileAt(path);
    if (file === null) {
      if (isNamedLikeTranscript(path)) {
        listing.problems.push({ path, reason: "unknownFile", code: null });
      }

      return;
    }

    try {
      const state: FileState | null = await unlessGone(async (): Promise<FileState> =>
        stateFrom(await lstat(join(this.root, path), { bigint: true })),
      );
      if (state !== null) {
        listing.files.push({ file, state });
      }
    } catch (error: unknown) {
      listing.problems.push({ path, reason: "unreadableFile", code: codeOf(error) });
    }
  }
}

/**
 * Tells whether an event about a path has to be followed up. Claude Code also adds to files that are not followed, and each
 * of these additions would ask for a new list. Below the folder of the agents, a name with a dot is taken for a file. If it
 * is a folder after all, the next sweep finds what is in it.
 */
function isWorthALook(path: string): boolean {
  if (!mayLeadToTranscripts(path)) {
    return false;
  }

  const [, , , ...belowAgents]: string[] = path.split("/");
  const isNamedLikeFile: boolean = belowAgents.at(-1)?.includes(".") ?? false;

  return !isNamedLikeFile || followedFileAt(path) !== null;
}

/**
 * Runs what reaches a file and answers with `null` when the file is gone.
 *
 * @throws {@link UnreadablePathError} if the system refuses for another reason.
 */
async function unlessGone<Result>(reach: () => Promise<Result>): Promise<Result | null> {
  try {
    return await reach();
  } catch (error: unknown) {
    const code: string = codeOf(error);
    if (GONE.has(code)) {
      return null;
    }

    throw new UnreadablePathError(code, { cause: error });
  }
}

/**
 * Names the failure of the system. Node.js gives its own errors a code too, such as for an argument that makes no sense,
 * but only a failed call of the system names that call.
 *
 * @throws the error itself if it does not come from the system, because it is then a mistake in the code.
 */
function codeOf(error: unknown): string {
  if (error instanceof UnreadablePathError) {
    return error.code;
  }
  if (error instanceof Error && "syscall" in error && "code" in error && typeof error.code === "string") {
    return error.code;
  }

  throw error;
}

function stateFrom(stats: BigIntStats): FileState {
  return { fileId: `${stats.dev}:${stats.ino}`, size: Number(stats.size), modifiedAt: stats.mtimeNs };
}

async function readBytes(handle: FileHandle, from: number, length: number): Promise<Buffer> {
  const bytes: Buffer = Buffer.allocUnsafe(length);
  let filled = 0;
  while (filled < length) {
    const { bytesRead }: { bytesRead: number } = await handle.read(bytes, filled, length - filled, from + filled);
    if (bytesRead === 0) {
      break;
    }
    filled += bytesRead;
  }

  return bytes.subarray(0, filled);
}
