// Stands in for node:sqlite while the unit tests run, as docs/design/0004-workspace-and-checks.md describes. Code may
// import it like the real module, but opening a database fails.

import { getBuiltinModule } from "node:process";

// The unit tests replace every import of node:sqlite with this file, so it reaches the real module in another way.
const sqlite = getBuiltinModule("node:sqlite");

export const { backup, constants, Session, StatementSync } = sqlite;

/** Refuses to open a database, also one in memory. */
export class DatabaseSync {
  /** @throws {Error} Always, because a unit test mocks what reaches the database. */
  constructor() {
    throw new Error(
      "Only an integration test opens a real database. Name the test <file>.integration.test.ts, or mock the repository.",
    );
  }
}

export default { ...sqlite, DatabaseSync };
