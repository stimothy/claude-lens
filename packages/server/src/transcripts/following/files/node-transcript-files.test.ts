import { EventEmitter } from "node:events";
import { constants, Dirent, Stats } from "node:fs";
import { FileHandle, lstat, open, readdir } from "node:fs/promises";
import { join } from "node:path";
import { beforeEach, expect, Mock, test, vi } from "vitest";

import { NodeTranscriptFiles, WatchedFolder, WatchFolder } from "./node-transcript-files";
import { FilePart, FileWatch, TranscriptListing } from "./transcript-files";
import { UnfollowedPathError } from "./unfollowed-path-error";
import { UnreadablePathError } from "./unreadable-path-error";

const ROOT = "/made-up/projects";
const NO_LINK = { isSymbolicLink: (): boolean => false } as unknown as Stats;
const LINK = { isSymbolicLink: (): boolean => true } as unknown as Stats;

vi.mock("node:fs/promises", (): object => ({ lstat: vi.fn(), open: vi.fn(), readdir: vi.fn() }));

beforeEach((): void => {
  vi.resetAllMocks();
  vi.mocked(lstat).mockResolvedValue(NO_LINK);
});

test("a folder and a file that are gone right after they were found are no problem", async (): Promise<void> => {
  vi.mocked(readdir)
    .mockResolvedValueOnce([entry("bakery", "folder"), entry("garden", "folder")])
    .mockRejectedValueOnce(systemError("ENOENT"))
    .mockResolvedValueOnce([entry("session-2.jsonl", "file")]);
  vi.mocked(lstat)
    .mockResolvedValueOnce(NO_LINK)
    .mockResolvedValueOnce(NO_LINK)
    .mockRejectedValueOnce(systemError("ENOENT"));

  const listing: TranscriptListing = await new NodeTranscriptFiles(ROOT, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [] });
  expect(lstat).toHaveBeenCalledTimes(3);
});

test("what is neither a file nor a folder is passed over", async (): Promise<void> => {
  vi.mocked(readdir)
    .mockResolvedValueOnce([entry("bakery", "folder")])
    .mockResolvedValueOnce([entry("session-1.jsonl", "pipe")]);

  const listing: TranscriptListing = await new NodeTranscriptFiles(ROOT, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [] });
  expect(lstat).toHaveBeenCalledExactlyOnceWith(join(ROOT, "bakery"));
});

test("a folder that became a link after it was found is reported and not listed", async (): Promise<void> => {
  vi.mocked(readdir).mockResolvedValueOnce([entry("bakery", "folder")]);
  vi.mocked(lstat).mockResolvedValueOnce(LINK);

  const listing: TranscriptListing = await new NodeTranscriptFiles(ROOT, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [{ path: "bakery", reason: "symbolicLink", code: null }] });
  expect(readdir).toHaveBeenCalledOnce();
});

test("a folder is not listed when one above it became a link", async (): Promise<void> => {
  vi.mocked(readdir)
    .mockResolvedValueOnce([entry("bakery", "folder")])
    .mockResolvedValueOnce([entry("session-1", "folder")]);
  vi.mocked(lstat).mockResolvedValueOnce(NO_LINK).mockResolvedValueOnce(LINK);

  const listing: TranscriptListing = await new NodeTranscriptFiles(ROOT, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [{ path: "bakery", reason: "symbolicLink", code: null }] });
  expect(readdir).toHaveBeenCalledTimes(2);
});

test("a file is opened only to read it, without following a link and without waiting", async (): Promise<void> => {
  vi.mocked(open).mockResolvedValueOnce(handleOf("0123", 4) as unknown as FileHandle);

  await new NodeTranscriptFiles(ROOT, "darwin").read("bakery/session-1.jsonl", 0, 100);

  expect(open).toHaveBeenCalledExactlyOnceWith(
    join(ROOT, "bakery/session-1.jsonl"),
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
});

test("a file that became a link right before it is opened is read as missing", async (): Promise<void> => {
  vi.mocked(open).mockRejectedValueOnce(systemError("ELOOP"));

  const part: FilePart | null = await new NodeTranscriptFiles(ROOT, "darwin").read("bakery/session-1.jsonl", 0, 100);

  expect(part).toBeNull();
});

test("what is opened and turns out to be no file is closed and refused", async (): Promise<void> => {
  const handle: MadeUpHandle = handleOf("", 4);
  handle.stat.mockResolvedValue({ dev: 1n, ino: 2n, size: 0n, mtimeNs: 3n, isFile: (): boolean => false });
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);
  const files = new NodeTranscriptFiles(ROOT, "darwin");

  await expect(files.read("bakery/session-1.jsonl", 0, 100)).rejects.toEqual(
    new UnfollowedPathError("bakery/session-1.jsonl", "notAFile"),
  );
  expect(handle.read).not.toHaveBeenCalled();
  expect(handle.close).toHaveBeenCalledOnce();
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
  handle.stat.mockResolvedValue({ dev: 1n, ino: 2n, size: 10n, mtimeNs: 3n, isFile: (): boolean => true });
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);

  const part: FilePart | null = await new NodeTranscriptFiles(ROOT, "darwin").read("bakery/session-1.jsonl", 0, 100);

  expect(part).toEqual({ state: { fileId: "1:2", size: 10, modifiedAt: 3n }, bytes: Buffer.from("0123") });
});

test("the state of a file is taken before its bytes, so that a line added meanwhile is still news", async (): Promise<void> => {
  const handle: MadeUpHandle = handleOf("0123", 4);
  handle.stat.mockImplementation((): Promise<object> => {
    const size: bigint = handle.read.mock.calls.length === 0 ? 4n : 9n;

    return Promise.resolve({ dev: 1n, ino: 2n, size, mtimeNs: 3n, isFile: (): boolean => true });
  });
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);

  const part: FilePart | null = await new NodeTranscriptFiles(ROOT, "darwin").read("bakery/session-1.jsonl", 0, 100);

  expect(part?.state.size).toBe(4);
});

test("a mistake in the code that shows while a folder is listed ends the list", async (): Promise<void> => {
  const mistake = new TypeError("A mistake in the code.");
  vi.mocked(readdir).mockRejectedValueOnce(mistake);

  await expect(new NodeTranscriptFiles(ROOT, "darwin").list()).rejects.toBe(mistake);
});

test("a mistake in the code that shows while a file is listed ends the list", async (): Promise<void> => {
  const mistake = new TypeError("A mistake in the code.");
  vi.mocked(readdir)
    .mockResolvedValueOnce([entry("bakery", "folder")])
    .mockResolvedValueOnce([entry("session-1.jsonl", "file")]);
  vi.mocked(lstat).mockResolvedValueOnce(NO_LINK).mockRejectedValueOnce(mistake);

  await expect(new NodeTranscriptFiles(ROOT, "darwin").list()).rejects.toBe(mistake);
});

test("a file is closed when reading it fails", async (): Promise<void> => {
  const handle: MadeUpHandle = handleOf("0123", 3);
  handle.read.mockRejectedValue(systemError("EIO"));
  vi.mocked(open).mockResolvedValueOnce(handle as unknown as FileHandle);
  const files = new NodeTranscriptFiles(ROOT, "darwin");

  await expect(files.read("bakery/session-1.jsonl", 0, 100)).rejects.toMatchObject({ code: "EIO" });
  expect(handle.close).toHaveBeenCalledOnce();
});

test("on macOS the whole tree is watched", (): void => {
  const watcher = new MadeUpWatcher();

  new NodeTranscriptFiles(ROOT, "darwin", watcher.watch).watch(vi.fn(), vi.fn());

  expect(watcher.folder).toBe(ROOT);
  expect(watcher.options).toEqual({ recursive: true });
});

test.each<NodeJS.Platform>(["linux", "win32"])("on %s nothing is watched", (platform: NodeJS.Platform): void => {
  const watchFolder: Mock = vi.fn();

  const watch: FileWatch | null = new NodeTranscriptFiles(ROOT, platform, watchFolder).watch(vi.fn(), vi.fn());

  expect(watch).toBeNull();
  expect(watchFolder).not.toHaveBeenCalled();
});

test.each([
  null,
  "bakery",
  "bakery/notes.txt",
  "bakery/session-1",
  "bakery/session-1.jsonl",
  "bakery/session-1/subagents",
  "bakery/session-1/subagents/night",
  "bakery/session-1/subagents/night.shift/late",
  "bakery/session-1/subagents/night.shift/agent-7.jsonl",
  "bakery/session-1/subagents/agent-7.jsonl",
  "bakery/session-1/subagents/agent-7.meta.json",
])("an event about %s becomes a hint", (path: string | null): void => {
  expect(hintsAfterEventAbout(path)).toEqual([path]);
});

test.each([
  "bakery/session-1/tool-results",
  "bakery/session-1/tool-results/result.txt",
  "bakery/session-1/title.json",
  "bakery/session-1/subagents/calls.jsonl",
  "bakery/session-1/subagents/calls/calls.jsonl.record",
])("an event about %s, which no list can turn into a followed file, is left out", (path: string): void => {
  expect(hintsAfterEventAbout(path)).toEqual([]);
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

test.each([
  new TypeError("A mistake in the code."),
  Object.assign(new Error("Not from the system."), { code: 5, syscall: "made-up" }),
  Object.assign(new RangeError("A wrong argument."), { code: "ERR_OUT_OF_RANGE" }),
])("an error that the system did not report is not taken for a refusal: %s", (mistake: Error): void => {
  const watchFolder: WatchFolder = (): never => {
    throw mistake;
  };
  const files = new NodeTranscriptFiles(ROOT, "darwin", watchFolder);

  expect((): unknown => files.watch(vi.fn(), vi.fn())).toThrow(mistake);
});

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
  options: object = {};
  readonly close: Mock = vi.fn();
  onEvent: (event: string, path: string | null) => void = vi.fn();

  readonly watch: WatchFolder = (
    folder: string,
    options: { recursive: true },
    onEvent: (event: string, path: string | null) => void,
  ): WatchedFolder => {
    this.folder = folder;
    this.options = options;
    this.onEvent = onEvent;

    return this;
  };
}

function hintsAfterEventAbout(path: string | null): unknown[] {
  const watcher = new MadeUpWatcher();
  const onHint: Mock = vi.fn();
  new NodeTranscriptFiles(ROOT, "darwin", watcher.watch).watch(onHint, vi.fn());

  watcher.onEvent("rename", path);

  return onHint.mock.calls.flat();
}

function systemError(code: string): Error {
  return Object.assign(new Error(code), { code, syscall: "made-up" });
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
    stat: vi
      .fn()
      .mockResolvedValue({ dev: 1n, ino: 2n, size: BigInt(bytes.length), mtimeNs: 3n, isFile: (): boolean => true }),
    read: vi.fn((target: Buffer, offset: number, length: number, position: number): Promise<{ bytesRead: number }> => {
      const piece: Buffer = bytes.subarray(position, position + Math.min(length, mostBytesAtOnce));

      return Promise.resolve({ bytesRead: piece.copy(target, offset) });
    }),
    close: vi.fn().mockResolvedValue(undefined),
  };
}
