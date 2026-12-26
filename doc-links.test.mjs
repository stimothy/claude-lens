// Holds that a link in the documentation leads to a file that is there, which the Markdown linter does not look at.
// docs/design/0002-markdown-linting.md describes it.

import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";

const DOCUMENTS = ["*.md", "docs/**/*.md", ".github/**/*.md"];
// The records of the War Table. A link there can wait for the change that brings them up to date.
const RECORDS = /^docs\/(?:BACKLOG|DECISIONS|PROGRESS|QUESTIONS|backlog|decisions|questions)\b/;

test("every link of a document to a file of the project leads to one", () => {
  const documents = globSync(DOCUMENTS, { cwd: import.meta.dirname }).filter((file) => !RECORDS.test(file));

  const lost = documents.flatMap((file) =>
    filesLinkedIn(readFileSync(join(import.meta.dirname, file), "utf8"))
      .filter((target) => !existsSync(join(import.meta.dirname, dirname(file), target)))
      .map((target) => `${file}: ${target}`),
  );

  expect(documents).toContain("docs/README.md");
  expect(lost).toEqual([]);
});

test.each([
  ["See [the study](study/S0001-made-up.md).", ["study/S0001-made-up.md"]],
  ["[One](a.md#part) and [`two`](../b.ts), ![three](c.png)", ["a.md", "../b.ts", "c.png"]],
  ["[Elsewhere](https://example.com/a.md), [here](#part) and [mail](mailto:a@example.com)", []],
  ["`[no link](a.md)`", []],
  ["Between `code` and [a link](a.md) and `code`, [``two ` ticks``](b.md) and ``[no ` link](c.md)``", ["a.md", "b.md"]],
  ["```text\n[no link](a.md)\n```", []],
])("the files that are linked in %j are found", (text, files) => {
  expect(filesLinkedIn(text)).toEqual(files);
});

function filesLinkedIn(markdown) {
  const withoutFences = markdown.replace(/^(```+).*?^\1/gms, "");
  // From the left, each span of code goes from some backticks to the next ones that are as many. What stands between two spans
  // is no code, and a link whose text is code stays a link.
  const withoutCode = withoutFences.replace(/(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)/g, "");

  return [...withoutCode.matchAll(/\]\(([^)\s#]+)[^)]*\)/g)]
    .map(([, target]) => target)
    .filter((target) => !/^[a-z]+:/i.test(target));
}
