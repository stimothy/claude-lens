import { BigIntStats, constants, Dirent, watch } from "node:fs";
import { FileHandle, lstat, open, readdir } from "node:fs/promises";
import { join } from "node:path";

import { FilePart, FileState, FileWatch, TranscriptFiles, TranscriptListing } from "./transcript-files";
import { FollowedFile, followedFileAt, isNamedLikeTranscript, mayLeadToTranscripts } from "./transcript-path";
import { UnreadablePathError } from "./unreadable-path-error";

const ROOT = ".";
// Only here does Node.js have the system watch a whole tree. Elsewhere it would walk through the tree while everything else
// waits, and take one watch for every file from a limited number that Claude Code needs too.
const WATCHED_PLATFORM: NodeJS.Platform = "darwin";
// Opens a file only to read it, and not at all if a link has taken its place.
const READ_WITHOUT_FOLLOWING_A_LINK: number = constants.O_RDONLY | constants.O_NOFOLLOW;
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

/** Reads the transcripts from the disk, through the file system of Node.js. */
export class NodeTranscriptFiles implements TranscriptFiles {
  private readonly root: string;
  private readonly platform: NodeJS.Platform;
  private readonly watchFolder: WatchFolder;

  /** Takes the folder of all projects, which may itself be a link, and the platform that the server runs on. */
  constructor(root: string, platform: NodeJS.Platform, watchFolder: WatchFolder = watch) {
    this.root = root;
    this.platform = platform;
    this.watchFolder = watchFolder;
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
   */
  async read(path: string, from: number, length: number): Promise<FilePart | null> {
    return unlessGone(async (): Promise<FilePart> => {
      const handle: FileHandle = await open(join(this.root, path), READ_WITHOUT_FOLLOWING_A_LINK);
      try {
        const state: FileState = stateFrom(await handle.stat({ bigint: true }));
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
