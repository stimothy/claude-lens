import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  BigIntStats,
  chmodSync,
  closeSync,
  constants,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  watch,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../../../configuration/temporary-folder.test-helper";
import { FollowingProblem } from "./following-problem";
import { NodeTranscriptFiles } from "./node-transcript-files";
import { FilePart, FileState, ListedFile, TranscriptListing } from "./transcript-files";
import { UnfollowedPathError } from "./unfollowed-path-error";
import { UnreadablePathError } from "./unreadable-path-error";

const BAKERY = "bakery/session-1.jsonl";

test("the transcripts and the files about agents are found, and nothing else", async (): Promise<void> => {
  const root: string = temporaryFolder();
  const followed: string[] = [
    BAKERY,
    "bakery/session-1/subagents/agent-7.jsonl",
    "bakery/session-1/subagents/agent-7.meta.json",
    "bakery/session-1/subagents/night/agent-8.jsonl",
    "garden/session-2.jsonl",
  ];
  const passedOver: string[] = ["bakery/notes.txt", "bakery/session-1/tool-results/result.jsonl", "settings.json"];
  [...followed, ...passedOver].forEach((path: string): void => write(root, path, "{}\n"));

  const listing: TranscriptListing = await new NodeTranscriptFiles(root, "darwin").list();

  expect(pathsOf(listing).sort()).toEqual(followed);
  expect(listing.problems).toEqual([]);
});

test("a file is listed in the state it is in", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  const { dev, ino, mtimeNs }: BigIntStats = statSync(join(root, BAKERY), { bigint: true });

  const listing: TranscriptListing = await new NodeTranscriptFiles(root, "darwin").list();

  expect(listing.files.map(({ state }: ListedFile): FileState => state)).toEqual([
    { fileId: `${dev}:${ino}`, size: 6, modifiedAt: mtimeNs },
  ]);
});

test("a file of rows in an unexpected place is reported", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, "bakery/session-1/subagents/calls.jsonl", "{}\n");
  write(root, "bakery/agent-7.jsonl", "{}\n");
  write(root, "stray.jsonl", "{}\n");

  const listing: TranscriptListing = await new NodeTranscriptFiles(root, "darwin").list();

  expect(listing.files).toEqual([]);
  expect(sorted(listing.problems)).toEqual([
    { path: "bakery/agent-7.jsonl", reason: "unknownFile", code: null },
    { path: "bakery/session-1/subagents/calls.jsonl", reason: "unknownFile", code: null },
    { path: "stray.jsonl", reason: "unknownFile", code: null },
  ]);
});

test("a symbolic link that is found is reported and not followed", async (): Promise<void> => {
  const root: string = temporaryFolder();
  const outside: string = temporaryFolder();
  write(outside, "elsewhere/session-9.jsonl", "a secret\n");
  mkdirSync(join(root, "bakery/session-1/tool-results"), { recursive: true });
  symlinkSync(join(outside, "elsewhere"), join(root, "linked"));
  symlinkSync(join(outside, "elsewhere/session-9.jsonl"), join(root, BAKERY));
  symlinkSync(join(outside, "elsewhere"), join(root, "bakery/session-1/subagents"));
  symlinkSync(join(outside, "elsewhere"), join(root, "bakery/session-1/results"));
  symlinkSync(join(outside, "elsewhere/session-9.jsonl"), join(root, "bakery/session-1/notes.jsonl"));
  const files = new NodeTranscriptFiles(root, "darwin");

  const listing: TranscriptListing = await files.list();

  expect(listing.files).toEqual([]);
  expect(sorted(listing.problems)).toEqual([
    { path: BAKERY, reason: "symbolicLink", code: null },
    { path: "bakery/session-1/notes.jsonl", reason: "symbolicLink", code: null },
    { path: "bakery/session-1/subagents", reason: "symbolicLink", code: null },
    { path: "linked", reason: "symbolicLink", code: null },
  ]);
  await expect(files.read(BAKERY, 0, 100)).rejects.toEqual(new UnfollowedPathError(BAKERY, "symbolicLink"));
});

test("a link in the place of a file is refused on a system that cannot open a file without following links", async (): Promise<void> => {
  const root: string = temporaryFolder();
  const outside: string = temporaryFolder();
  write(outside, "session-9.jsonl", "a secret\n");
  mkdirSync(join(root, "bakery"));
  symlinkSync(join(outside, "session-9.jsonl"), join(root, BAKERY));
  const files = new NodeTranscriptFiles(root, "win32", watch, constants.O_RDONLY);

  await expect(files.read(BAKERY, 0, 100)).rejects.toEqual(new UnfollowedPathError(BAKERY, "symbolicLink"));
});

test.each(["bakery", "bakery/session-1", "bakery/session-1/subagents"])(
  "a file is not read when %s, a folder above it, was replaced by a link",
  async (folder: string): Promise<void> => {
    const root: string = temporaryFolder();
    const agent = "bakery/session-1/subagents/agent-7.jsonl";
    write(root, agent, "a secret\n");
    const moved: string = join(temporaryFolder(), "moved");
    renameSync(join(root, folder), moved);
    symlinkSync(moved, join(root, folder));

    await expect(new NodeTranscriptFiles(root, "darwin").read(agent, 0, 100)).rejects.toEqual(
      new UnfollowedPathError(folder, "symbolicLink"),
    );
  },
);

test("a named pipe in the place of a file is refused and does not hold up the reading", async (): Promise<void> => {
  const root: string = temporaryFolder();
  const pipe: string = join(root, BAKERY);
  mkdirSync(dirname(pipe));
  execFileSync("mkfifo", [pipe]);
  onTestFinished((): void => releaseReaderOf(pipe));

  await expect(new NodeTranscriptFiles(root, "darwin").read(BAKERY, 0, 100)).rejects.toEqual(
    new UnfollowedPathError(BAKERY, "notAFile"),
  );
});

test("the folder of all projects may itself be a link, and a link below it is still not followed", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, `projects/${BAKERY}`, "flour\n");
  symlinkSync(join(root, "projects"), join(root, "link"));
  symlinkSync(join(root, "projects/bakery"), join(root, "projects/linked"));
  const files = new NodeTranscriptFiles(join(root, "link"), "darwin");

  const listing: TranscriptListing = await files.list();
  const part: FilePart | null = await files.read(BAKERY, 0, 100);

  expect(pathsOf(listing)).toEqual([BAKERY]);
  expect(listing.problems).toEqual([{ path: "linked", reason: "symbolicLink", code: null }]);
  expect(part?.bytes.toString("utf8")).toBe("flour\n");
});

test("a missing folder of all projects is a problem and no failure", async (): Promise<void> => {
  const files = new NodeTranscriptFiles(join(temporaryFolder(), "projects"), "darwin");

  const listing: TranscriptListing = await files.list();

  expect(listing).toEqual({ files: [], problems: [{ path: ".", reason: "unreadableFolder", code: "ENOENT" }] });
});

test("a folder that cannot be listed hides only its own files", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  write(root, "garden/session-2.jsonl", "seeds\n");
  closeTo(join(root, "bakery"), 0o000);

  const listing: TranscriptListing = await new NodeTranscriptFiles(root, "darwin").list();

  expect(pathsOf(listing)).toEqual(["garden/session-2.jsonl"]);
  expect(listing.problems).toEqual([{ path: "bakery", reason: "unreadableFolder", code: "EACCES" }]);
});

test("a file whose folder gives only names is reported", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  closeTo(join(root, "bakery"), 0o400);

  const listing: TranscriptListing = await new NodeTranscriptFiles(root, "darwin").list();

  expect(listing).toEqual({ files: [], problems: [{ path: BAKERY, reason: "unreadableFile", code: "EACCES" }] });
});

test.each([
  { about: "from the start", from: 0, length: 5, expected: "flour" },
  { about: "from the middle", from: 6, length: 3, expected: "wat" },
  { about: "beyond the end", from: 6, length: 100, expected: "water\n" },
  { about: "behind the end", from: 50, length: 100, expected: "" },
])("bytes are read $about", async ({ from, length, expected }: ReadCase): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\nwater\n");

  const part: FilePart | null = await new NodeTranscriptFiles(root, "darwin").read(BAKERY, from, length);

  expect(part?.bytes.toString("utf8")).toBe(expected);
  expect(part?.state.size).toBe(12);
});

test("a file keeps its identity when it grows or is moved, and loses it when another takes its place", async (): Promise<void> => {
  const root: string = temporaryFolder();
  const files = new NodeTranscriptFiles(root, "darwin");
  write(root, BAKERY, "flour\n");
  const first: string | undefined = await fileIdOf(files, BAKERY);

  appendFileSync(join(root, BAKERY), "water\n");
  renameSync(join(root, BAKERY), join(root, "bakery/moved.jsonl"));
  write(root, "bakery/new.jsonl", "sugar\n");
  renameSync(join(root, "bakery/new.jsonl"), join(root, BAKERY));

  expect(first).toMatch(/^\d+:\d+$/);
  expect(await fileIdOf(files, "bakery/moved.jsonl")).toBe(first);
  expect(await fileIdOf(files, BAKERY)).not.toBe(first);
});

test.each([
  { how: "it is gone", remove: BAKERY },
  { how: "its folder is gone", remove: "bakery" },
])("a file is read as missing when $how", async ({ remove }: { remove: string }): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  rmSync(join(root, remove), { recursive: true });

  const part: FilePart | null = await new NodeTranscriptFiles(root, "darwin").read(BAKERY, 0, 100);

  expect(part).toBeNull();
});

test.each([Number.NaN, 0.5, -5])(
  "an offset of %s, which only a mistake in the code can give, is no refusal of the system",
  async (offset: number): Promise<void> => {
    const root: string = temporaryFolder();
    write(root, BAKERY, "flour\n");

    await expect(new NodeTranscriptFiles(root, "darwin").read(BAKERY, offset, 3)).rejects.toThrow(RangeError);
  },
);

test("a file that may only be read is read", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  chmodSync(join(root, BAKERY), 0o400);

  const part: FilePart | null = await new NodeTranscriptFiles(root, "darwin").read(BAKERY, 0, 100);

  expect(part?.bytes.toString("utf8")).toBe("flour\n");
});

test("a file whose folder was replaced by a file is read as missing", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, "bakery", "no folder any more\n");

  const part: FilePart | null = await new NodeTranscriptFiles(root, "darwin").read(BAKERY, 0, 100);

  expect(part).toBeNull();
});

test("a file that may not be read is refused with the code of the system", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  closeTo(join(root, BAKERY), 0o000);

  await expect(new NodeTranscriptFiles(root, "darwin").read(BAKERY, 0, 100)).rejects.toMatchObject({
    name: "UnreadablePathError",
    code: "EACCES",
  });
});

test("looking and reading leave the folder as it was", async (): Promise<void> => {
  const root: string = temporaryFolder();
  write(root, BAKERY, "flour\n");
  chmodSync(join(root, BAKERY), 0o400);
  const before: string[] = snapshotOf(root);
  const files = new NodeTranscriptFiles(root, "darwin");

  await files.list();
  await files.read(BAKERY, 0, 100);

  expect(snapshotOf(root)).toEqual(before);
});

test("the watch of the system cannot start on a missing folder", (): void => {
  const files = new NodeTranscriptFiles(join(temporaryFolder(), "projects"), "darwin");

  expect((): unknown => files.watch(ignoreHint, ignoreFailure)).toThrow(UnreadablePathError);
});

interface ReadCase {
  from: number;
  length: number;
  expected: string;
}

function write(root: string, path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

/** Takes access to a path away until the test ends, so that the folder can still be removed. */
function closeTo(path: string, mode: number): void {
  chmodSync(path, mode);
  onTestFinished((): void => chmodSync(path, 0o700));
}

/**
 * Ends the wait of a reader that is stuck at a named pipe. Without this, a test that fails for that reason would leave a
 * thread behind that keeps the whole test run from ending.
 */
function releaseReaderOf(pipe: string): void {
  try {
    closeSync(openSync(pipe, constants.O_WRONLY | constants.O_NONBLOCK));
  } catch (error: unknown) {
    // The system says so when nobody is waiting, which is how it should be.
    expect(error).toMatchObject({ code: "ENXIO" });
  }
}

function pathsOf(listing: TranscriptListing): string[] {
  return listing.files.map(({ file }: ListedFile): string => file.path);
}

function sorted(problems: FollowingProblem[]): FollowingProblem[] {
  return problems.sort((one: FollowingProblem, other: FollowingProblem): number => (one.path < other.path ? -1 : 1));
}

async function fileIdOf(files: NodeTranscriptFiles, path: string): Promise<string | undefined> {
  return (await files.read(path, 0, 0))?.state.fileId;
}

function snapshotOf(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: "utf8" }).map((path: string): string => {
    const { ino, mode, mtimeNs, ctimeNs, size }: BigIntStats = statSync(join(root, path), { bigint: true });
    const content: string = path.endsWith(".jsonl") ? readFileSync(join(root, path), "utf8") : "";

    return [path, ino, mode, mtimeNs, ctimeNs, size, content].join(" ");
  });
}

function ignoreHint(path: string | null): void {
  throw new Error(`No hint was expected about ${String(path)}.`);
}

function ignoreFailure(error: UnreadablePathError): void {
  throw error;
}
