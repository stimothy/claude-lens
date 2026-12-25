import { expect, test } from "vitest";

import { OpeningProgram, openingProgramOf } from "./opening-program";

test.each<[NodeJS.Platform, OpeningProgram]>([
  ["darwin", { name: "open", words: [] }],
  ["linux", { name: "xdg-open", words: [] }],
  ["win32", { name: "rundll32", words: ["url.dll,FileProtocolHandler"] }],
])("on %s, the system's own program opens a page", (system: NodeJS.Platform, program: OpeningProgram): void => {
  expect(openingProgramOf(system)).toEqual(program);
});
