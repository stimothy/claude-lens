// Holds that a link in the documentation leads to a file that is there, which the Markdown linter does not look at.
// docs/design/0002-markdown-linting.md describes it.

import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";

import { filesLinkedIn } from "./doc-links.test-helper.mjs";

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
  ["[One](a.md#part) and [`two`](../b.ts), ![three](c.png), [four]( d.md)", ["a.md", "../b.ts", "c.png", "d.md"]],
  ["[Elsewhere](https://example.com/a.md), [here](#part) and [mail](mailto:a@example.com)", []],
  ["[guide](<a.md>), [with a space](<b c.md#part> 'Title') and [here](<#part>)", ["a.md", "b c.md"]],
])("the files that are linked in %j are found", (text, files) => {
  expect(filesLinkedIn(text)).toEqual(files);
});

test.each([
  ["[guide][g]\n\n[g]: a.md", ["a.md"]],
  ["[one]: <b c.md>\n   [`two`]: d.md#part 'Title'\n[three]:\n  e.md", ["b c.md", "d.md", "e.md"]],
  ["- [in a list]: a.md\n\n> 1. > [in quotes]: b.md", ["a.md", "b.md"]],
  ["[elsewhere]: https://example.com/a.md\n[here]: #part\n[^1]: A footnote.", []],
])("the files that %j defines for its references are found", (text, files) => {
  expect(filesLinkedIn(text)).toEqual(files);
});

test.each([
  ["a fence of backticks", "```text\n[no](a.md)\n```"],
  ["a fence of tildes", "~~~text\n[no](a.md)\n~~~"],
  ["a fence that is not at the edge", "   ```\n   [no](a.md)\n   ```"],
  ["a fence in a list", "10. Run:\n\n    ```sh\n    [no](a.md)\n    ```"],
  ["a fence that begins an item", "- ```\n  [no](a.md)\n  ```"],
  ["a fence in a quote", "> ```\n> [no](a.md)\n>\n> ```"],
  ["lines in a fence that do not end it", "````\n```\n~~~~\n```` text\n[no](a.md)\n````"],
  ["a span of code", "`[no](a.md)`"],
  ["a span with a backtick in it", "``[no ` link](a.md)``"],
  ["a span over two lines", "A `span of\ncode with [no](a.md)` in it"],
])("%s hides its example, and not the link after it", (_, example) => {
  expect(filesLinkedIn(`${example}\n\nA [link](real.md)`)).toEqual(["real.md"]);
});

test.each([
  ["between spans of code", "`code` and [a link](real.md) and `code`"],
  ["whose text is code", "[``two ` ticks``](real.md)"],
  ["between spans of which one began a line before", "A `span of\ncode` and [a link](real.md) and `code`"],
  [
    "between spans of an item of which one began a line before",
    "- A `span of\n  code` and [a link](real.md) and `code`",
  ],
  ["after a lone backtick and the end of its paragraph", "A ` alone\n\nand [a link](real.md) and ` again"],
  ["between two lone backticks of a list", "- A ` alone\n- [a link](real.md) and ` again"],
  ["between two lone backticks of a table", "| ` | [a link](real.md) | ` |\n| --- | --- | --- |"],
  ["between a lone backtick of a heading and one of a text", "# A ` alone\nand [a link](real.md) and ` again"],
  ["between two escaped backticks", "\\` and [a link](real.md) and \\`"],
  ["after a backtick in a tag", '<b title="`"> and [a link](real.md) and `'],
  ["after a backtick in a comment", "Text <!-- <b> | ` --> and [a link](real.md) and `"],
  ["below a lone backtick in indented code", "     A ` alone\nand [a link](real.md) and `"],
  ["after a fence that never closes", "```\ncode\n\n[a link](real.md)"],
  ["after a fence with a line that seems to end it", "```\n    ```\n```\n[a link](real.md)\n```\n```"],
  ["between a fence that its list ends and another one", "- ```\n  code\n\n[a link](real.md)\n\n  ```"],
  ["between the fences of two quotes", "> ```\n\n[a link](real.md)\n\n> ```"],
  ["between tildes that begin no fence", "Text\n    ~~~\n    [a link](real.md)\n    ~~~"],
  ["between fences in comments", "<!--\n```\n-->\n[a link](real.md)\n<!--\n```\n-->"],
  ["that begins in a quote and ends behind it", "> [a link](\nreal.md)"],
  ["after the text that goes on behind a quote", "> A `span of\ncode` and [a link](real.md) and `code`"],
])("a link %s is never hidden", (_, text) => {
  expect(filesLinkedIn(text)).toEqual(["real.md"]);
});
