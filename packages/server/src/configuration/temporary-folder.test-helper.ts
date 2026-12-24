import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onTestFinished } from "vitest";

/** Creates an empty folder for the running test alone and removes it with all it holds when the test ends. */
export function temporaryFolder(): string {
  const folder: string = mkdtempSync(join(tmpdir(), "claude-lens-test-"));
  onTestFinished((): void => {
    rmSync(folder, { recursive: true });
  });

  return folder;
}
