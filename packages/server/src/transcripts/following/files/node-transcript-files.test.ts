import { EventEmitter } from "node:events";
import { Dirent } from "node:fs";
import { FileHandle, lstat, open, readdir } from "node:fs/promises";
import { beforeEach, expect, Mock, test, vi } from "vitest";

import { NodeTranscriptFiles, WatchedFolder, WatchFolder } from "./node-transcript-files";
import { FilePart, FileWatch, TranscriptListing } from "./transcript-files";
import { UnreadablePathError } from "./unreadable-path-error";

const ROOT = "/made-up/projects";

vi.mock("node:fs/promises", (): object => ({ lstat: vi.fn(), open: vi.fn(), readdir: vi.fn() }));

beforeEach((): void => {
  vi.resetAllMocks();
});

test("a folder and a file that are gone right after they were found are no problem", async (): Promise<void> => {
  vi.mocked(readdir)
    .mockResolvedValueOnce([entry("bakery", "folder"), entry("garden", "folder")])
    .mockRejectedValueOnce(systemError("ENOENT"))
    .mockResolvedValueOnce([entry("session-2.jsonl", "file")]);
  vi.mocked(lstat).mockRejectedValueOnce(systemError("ENOENT"));

  const listing: TranscriptListing = await new NodeTranscriptFiles(ROOT, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [] });
  expect(lstat).toHaveBeenCalledOnce();
});

test("what is neither a file nor a folder is passed over", async (): Promise<void> => {
  vi.mocked(readdir)
    .mockResolvedValueOnce([entry("bakery", "folder")])
    .mockResolvedValueOnce([entry("session-1.jsonl", "pipe")]);

  const listing: TranscriptListing = await new NodeTranscriptFiles(ROOT, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [] });
  expect(lstat).not.toHaveBeenCalled();
});

test("bytes that the system gives in pieces are put together, and the file is closed", async (): Promise<void> => {
  const handle: MadeUpHandle = handleOf("0123456789", 3);
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);

  const part: FilePart | null = await new NodeTranscriptFiles(ROOT, "darwin").read("bakery/session-1.jsonl", 2, 7);

  expect(part?.bytes.toString("utf8")).toBe("2345678");
  expect(handle.close).toHaveBeenCalledOnce();
});

test("a file that is shortened while it is read gives what is left", async (): Promise<void> => {
  const handle: MadeUpHandle = handleOf("0123", 3);
  handle.stat.mockResolvedValue({ dev: 1n, ino: 2n, size: 10n, mtimeNs: 3n });
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);

  const part: FilePart | null = await new NodeTranscriptFiles(ROOT, "darwin").read("bakery/session-1.jsonl", 0, 100);

  expect(part).toEqual({ state: { fileId: "1:2", size: 10, modifiedAt: 3n }, bytes: Buffer.from("0123") });
});

test("a file is closed when reading it fails", async (): Promise<void> => {
  const handle: MadeUpHandle = handleOf("0123", 3);
  handle.read.mockRejectedValue(systemError("EIO"));
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);
  const files = new NodeTranscriptFiles(ROOT, "darwin");

  await expect(files.read("bakery/session-1.jsonl", 0, 100)).rejects.toMatchObject({ code: "EIO" });
  expect(handle.close).toHaveBeenCalledOnce();
});

test("on macOS the whole tree is watched, except for what cannot lead to a transcript", (): void => {
  const watcher = new MadeUpWatcher();

  new NodeTranscriptFiles(ROOT, "darwin", watcher.watch).watch(vi.fn(), vi.fn());

  expect(watcher.folder).toBe(ROOT);
  expect(watcher.recursive).toBe(true);
  expect(watcher.ignore("bakery/session-1/subagents")).toBe(false);
  expect(watcher.ignore("bakery/session-1/tool-results")).toBe(true);
});

test.each<NodeJS.Platform>(["linux", "win32"])("on %s nothing is watched", (platform: NodeJS.Platform): void => {
  const watchFolder: Mock = vi.fn();

  const watch: FileWatch | null = new NodeTranscriptFiles(ROOT, platform, watchFolder).watch(vi.fn(), vi.fn());

  expect(watch).toBeNull();
  expect(watchFolder).not.toHaveBeenCalled();
});

test.each(["bakery/session-1.jsonl", null])("an event about %s becomes a hint", (path: string | null): void => {
  const watcher = new MadeUpWatcher();
  const onHint: Mock = vi.fn();
  new NodeTranscriptFiles(ROOT, "darwin", watcher.watch).watch(onHint, vi.fn());

  watcher.onEvent("rename", path);

  expect(onHint.mock.calls).toEqual([[path]]);
});

test("a watch that fails is reported with the code of the system", (): void => {
  const watcher = new MadeUpWatcher();
  const onFailure: Mock = vi.fn();
  new NodeTranscriptFiles(ROOT, "darwin", watcher.watch).watch(vi.fn(), onFailure);
  const cause: Error = systemError("EMFILE");

  watcher.emit("error", cause);

  expect(onFailure).toHaveBeenCalledExactlyOnceWith(new UnreadablePathError("EMFILE", { cause }));
});

test("a watch that cannot start is refused with the code of the system", (): void => {
  const watchFolder: WatchFolder = (): never => {
    throw systemError("ENOSPC");
  };
  const files = new NodeTranscriptFiles(ROOT, "darwin", watchFolder);

  expect((): unknown => files.watch(vi.fn(), vi.fn())).toThrow(
    new UnreadablePathError("ENOSPC", { cause: systemError("ENOSPC") }),
  );
});

test.each([new TypeError("A mistake in the code."), Object.assign(new Error("Not from the system."), { code: 5 })])(
  "an error that the system did not report is not taken for a refusal: %s",
  (mistake: Error): void => {
    const watchFolder: WatchFolder = (): never => {
      throw mistake;
    };
    const files = new NodeTranscriptFiles(ROOT, "darwin", watchFolder);

    expect((): unknown => files.watch(vi.fn(), vi.fn())).toThrow(mistake);
  },
);

test("a watch that is closed closes the one of the system", (): void => {
  const watcher = new MadeUpWatcher();

  new NodeTranscriptFiles(ROOT, "darwin", watcher.watch).watch(vi.fn(), vi.fn())?.close();

  expect(watcher.close).toHaveBeenCalledOnce();
});

interface MadeUpHandle {
  stat: Mock;
  read: Mock;
  close: Mock;
}

/** Stands in for the `watch` of Node.js and keeps what it was given. */
class MadeUpWatcher extends EventEmitter {
  folder = "";
  recursive = false;
  readonly close: Mock = vi.fn();
  ignore: (path: string) => boolean = vi.fn();
  onEvent: (event: string, path: string | null) => void = vi.fn();

  readonly watch: WatchFolder = (
    folder: string,
    options: { recursive: true; ignore: (path: string) => boolean },
    onEvent: (event: string, path: string | null) => void,
  ): WatchedFolder => {
    this.folder = folder;
    this.recursive = options.recursive;
    this.ignore = options.ignore;
    this.onEvent = onEvent;

    return this;
  };
}

function systemError(code: string): Error {
  return Object.assign(new Error(code), { code });
}

function entry(name: string, kind: "file" | "folder" | "pipe"): Dirent<Buffer<ArrayBuffer>> {
  return {
    name,
    isSymbolicLink: (): boolean => false,
    isDirectory: (): boolean => kind === "folder",
    isFile: (): boolean => kind === "file",
  } as unknown as Dirent<Buffer<ArrayBuffer>>;
}

/** An open file that gives only a few bytes at a time. */
function handleOf(content: string, mostBytesAtOnce: number): MadeUpHandle {
  const bytes: Buffer = Buffer.from(content);

  return {
    stat: vi.fn().mockResolvedValue({ dev: 1n, ino: 2n, size: BigInt(bytes.length), mtimeNs: 3n }),
    read: vi.fn((target: Buffer, offset: number, length: number, position: number): Promise<{ bytesRead: number }> => {
      const piece: Buffer = bytes.subarray(position, position + Math.min(length, mostBytesAtOnce));

      return Promise.resolve({ bytesRead: piece.copy(target, offset) });
    }),
    close: vi.fn().mockResolvedValue(undefined),
  };
}
