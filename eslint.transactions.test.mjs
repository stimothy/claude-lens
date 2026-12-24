import { ESLint } from "eslint";
import typescript from "typescript-eslint";
import { expect, test } from "vitest";

import { transactionRules } from "./eslint.transactions.mjs";

const REPOSITORY = "packages/server/src/sessions/database-session-repository.ts";

const linter = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [{ files: ["**/*.ts"], languageOptions: { parser: typescript.parser } }, transactionRules],
});

// The first run loads the parser and prepares the rules. It happens here and not in a test, because a test has a time
// limit that a busy machine can exceed.
await refusalsOf(REPOSITORY, "const answer = 7;");

test.each([
  [REPOSITORY, 'database.exec("BEGIN");'],
  [REPOSITORY, 'database.exec("BEGIN IMMEDIATE");'],
  [REPOSITORY, "database.exec('COMMIT');"],
  [REPOSITORY, "database.exec(`ROLLBACK`);"],
  [REPOSITORY, 'const statement = "SAVEPOINT call";'],
  [REPOSITORY, 'database.prepare("RELEASE call");'],
  [REPOSITORY, 'database.exec("END");'],
  [REPOSITORY, "database.exec(`\n  BEGIN;\n  DELETE FROM turn;\n`);"],
  [REPOSITORY, 'database.exec("DELETE FROM turn; COMMIT");'],
  [REPOSITORY, "database.exec(`DELETE FROM ${table};COMMIT`);"],
  [REPOSITORY, "database.exec(`BEGIN; DELETE FROM ${table}`);"],
  ["packages/server/src/sessions/session.integration.test.ts", 'database.exec("BEGIN");'],
  ["packages/server/src/start-server.ts", 'database.exec("BEGIN");'],
])("%s may not hold: %s", async (file, code) => {
  const refusals = await refusalsOf(file, code);

  expect(refusals).toEqual(["claude-lens/no-own-transaction"]);
});

test.each([
  ["packages/server/src/database/write-transaction.ts", 'database.exec("BEGIN IMMEDIATE");'],
  ["packages/server/src/database/migrate.integration.test.ts", 'database.exec("COMMIT");'],
  [REPOSITORY, 'const event = "end";'],
  [REPOSITORY, 'const reason = "END_TURN";'],
  [REPOSITORY, 'database.prepare("SELECT CASE WHEN id = 1 THEN 1 END FROM turn");'],
  [REPOSITORY, "database.prepare(`SELECT CASE WHEN ${time} IS NULL THEN 0 ELSE ${time} END FROM agent`);"],
  [REPOSITORY, "const answer = 7;"],
])("%s may hold: %s", async (file, code) => {
  const refusals = await refusalsOf(file, code);

  expect(refusals).toEqual([]);
});

async function refusalsOf(file, code) {
  const [result] = await linter.lintText(code, { filePath: file });

  return result.messages.map((message) => message.ruleId);
}
