import { appendFileSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { AddedLines, TranscriptLine } from "./added-lines";
import { NodeTranscriptFiles } from "./files/node-transcript-files";
import { ReadPosition } from "./read-position";
import { SYSTEM_CLOCK } from "./system-clock";
import { TranscriptFollower } from "./transcript-follower";

test("a transcript on the disk is followed as it grows, is moved and is replaced", async (): Promise<void> => {
  const root: string = temporaryFolder();
  mkdirSync(join(root, "bakery"));
  mkdirSync(join(root, "garden"));
  writeFileSync(join(root, "bakery/session-1.jsonl"), "flour\nwat");
  const positions = new Map<string, ReadPosition>();

  const atFirst: string[] = await textsOfOneRun(root, positions, 1);
  appendFileSync(join(root, "bakery/session-1.jsonl"), "er\n");
  const grown: string[] = await textsOfOneRun(root, positions, 1);
  renameSync(join(root, "bakery/session-1.jsonl"), join(root, "garden/session-1.jsonl"));
  appendFileSync(join(root, "garden/session-1.jsonl"), "salt\n");
  const moved: string[] = await textsOfOneRun(root, positions, 1);
  writeFileSync(join(root, "garden/session-1.jsonl"), "sugar\nbutter\neggs\nmilk\n");
  const replaced: string[] = await textsOfOneRun(root, positions, 4);

  expect([atFirst, grown, moved, replaced]).toEqual([
    ["flour"],
    ["water"],
    ["salt"],
    ["sugar", "butter", "eggs", "milk"],
  ]);
});

/** Runs a follower on a platform that is not watched until it has handed on as many lines as the test wrote. */
async function textsOfOneRun(root: string, positions: Map<string, ReadPosition>, lines: number): Promise<string[]> {
  const texts: string[] = [];
  const follower = new TranscriptFollower({
    files: new NodeTranscriptFiles(root, "linux"),
    clock: SYSTEM_CLOCK,
    positionOf: (fileId: string): ReadPosition | null => positions.get(fileId) ?? null,
    onLines: (added: AddedLines): Promise<void> => {
      texts.push(...added.lines.map(({ text }: TranscriptLine): string => text));
      positions.set(added.position.fileId, added.position);
      if (texts.length >= lines) {
        follower.stop();
      }

      return Promise.resolve();
    },
    onAgentFile: (): Promise<void> => Promise.resolve(),
    onProblemsChanged: (): void => {
      expect(follower.problems()).toMatchObject([{ path: ".", reason: "notWatched", code: null }]);
    },
    onTranscriptsFolderChanged: (): void => {
      throw new Error("The folder is there all the time.");
    },
  });
  await follower.run();

  return texts;
}
