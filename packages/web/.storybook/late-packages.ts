// The component tests load this file before the stories. It fails a run of a story in which the browser loads an installed
// package, because that takes long on a busy computer and counts against the time limit of the story.
// docs/design/0010-web-app.md explains it.

import { afterEach, beforeEach, TestContext } from "vitest";

let earlierErrors = 0;

beforeEach(({ task }: TestContext): void => {
  earlierErrors = task.result?.errors?.length ?? 0;
  performance.clearResourceTimings();
});

afterEach(({ task }: TestContext): void => {
  // Storybook loads more to report a problem that the accessibility check has found. The run has failed by then.
  if ((task.result?.errors?.length ?? 0) > earlierErrors) {
    return;
  }

  const loaded: string[] = performance.getEntriesByType("resource").map(({ name }: PerformanceEntry): string => name);
  const late: string[] = loaded.filter(isOfInstalledPackage).map(withoutItsFolder);
  if (late.length > 0) {
    throw new Error(
      `This story loaded installed packages while it ran, which counts against its time limit: ${late.join(", ")}. ` +
        "Have packages/web/.storybook/warm-up.ts load them before the first story.",
    );
  }
});

function isOfInstalledPackage(address: string): boolean {
  return address.includes("/node_modules/");
}

// Vite keeps the packages that it has prepared for the browser in a hidden folder, in files such as react-dom_client.js.
function withoutItsFolder(address: string): string {
  return address.replace(/^.*\/node_modules\/(\..*\/deps\/)?/, "").replace(/\?.*$/, "");
}
