import { DatabaseSync, StatementSync } from "node:sqlite";
import { expect, test } from "vitest";

test("a unit test may load code that imports SQLite", () => {
  expect(StatementSync).toBeTypeOf("function");
});

test("a unit test that opens a database fails", () => {
  expect(() => new DatabaseSync(":memory:")).toThrow("Only an integration test opens a real database.");
});
