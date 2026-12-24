import { expect, test } from "vitest";

import { ReadingProblem } from "../../sessions";
import { ProblemCounts } from "./problem-counts";

const MOST_NAMES = 250;

test("a problem that comes again is counted with the earlier ones, by its kind and its name", (): void => {
  const problems = new ProblemCounts([{ kind: "unknownRow", name: "oven", rowCount: 4 }]);

  problems.countRow("unknownRow", "oven");
  problems.countRow("unreadableRow", "oven");
  problems.countRow("unreadableRow", null);
  problems.countRow("unreadableRow", null);
  problems.countRow("unreadableRow", "null");

  expect(problems.soFar()).toEqual([
    { kind: "unknownRow", name: "oven", rowCount: 5 },
    { kind: "unreadableRow", name: "oven", rowCount: 1 },
    { kind: "unreadableRow", name: null, rowCount: 2 },
    { kind: "unreadableRow", name: "null", rowCount: 1 },
  ]);
});

test("a part that a row names twice is counted once for the row", (): void => {
  const problems = new ProblemCounts([]);

  problems.countUnknownParts(["crust", "crumb", "crust"]);
  problems.countUnknownParts(["crust"]);

  expect(problems.soFar()).toEqual([
    { kind: "unknownPart", name: "crust", rowCount: 2 },
    { kind: "unknownPart", name: "crumb", rowCount: 1 },
  ]);
});

test("a file keeps 250 names, and the rows with any other are counted together", (): void => {
  const problems = new ProblemCounts(rowsNamed(MOST_NAMES - 1));

  problems.countLineTooLong();
  problems.countRow("unknownRow", "the last name with room");
  problems.countRow("unknownRow", "rye");
  problems.countRow("unknownRow", "spelt");
  problems.countUnknownParts(["crust", "crumb"]);
  problems.countRow("unknownRow", "row 1");

  expect(problems.soFar().slice(1)).toEqual([
    ...rowsNamed(MOST_NAMES - 1).slice(1),
    { kind: "unreadableRow", name: "<tooLong>", rowCount: 1 },
    { kind: "unknownRow", name: "the last name with room", rowCount: 1 },
    { kind: "unknownRow", name: "<others>", rowCount: 2 },
    { kind: "unknownPart", name: "<others>", rowCount: 1 },
  ]);
  expect(problems.soFar()[0]).toEqual({ kind: "unknownRow", name: "row 1", rowCount: 2 });
});

test("the names of a file are the same when its problems were stored in between", (): void => {
  const problems = new ProblemCounts(rowsNamed(MOST_NAMES));
  problems.countRow("unknownRow", "rye");
  problems.countLineTooLong();

  const restored = new ProblemCounts(problems.soFar());
  restored.countRow("unknownRow", "spelt");
  restored.countLineTooLong();

  expect(restored.soFar().slice(MOST_NAMES)).toEqual([
    { kind: "unknownRow", name: "<others>", rowCount: 2 },
    { kind: "unreadableRow", name: "<tooLong>", rowCount: 2 },
  ]);
});

test("what was handed out before does not change when more is counted", (): void => {
  const problems = new ProblemCounts([]);
  problems.countRow("unknownRow", "oven");
  const before: ReadingProblem[] = problems.soFar();

  problems.countRow("unknownRow", "oven");

  expect(before).toEqual([{ kind: "unknownRow", name: "oven", rowCount: 1 }]);
});

function rowsNamed(count: number): ReadingProblem[] {
  return Array.from({ length: count }, (_value: unknown, index: number): ReadingProblem => ({
    kind: "unknownRow",
    name: `row ${index + 1}`,
    rowCount: 1,
  }));
}
