// Holds that a schema of the web app cannot drift from its type in the contract, as docs/design/0010-web-app.md says:
// every difference between the two fails the type check.

import { join } from "node:path";
import { expect, test } from "vitest";

import { runProgram } from "./run-program.test-helper.mjs";

const PROGRAM = join(import.meta.dirname, "check-made-up-file.mjs");
const PROJECT = join(import.meta.dirname, "packages/web/tsconfig.build.json");
const FILE = "src/api/answers/made-up.ts";
const TYPE = `interface Doubts { calls: number }
interface Answer extends Doubts { running: "running" | "unknown"; title: string | null; models: { id: string }[] }`;
const SCHEMA = {
  calls: "z.number()",
  running: 'z.enum(["running", "unknown"])',
  title: "z.string().nullable()",
  models: "z.array(z.object({ id: z.string() }))",
};
const DRIFTS = {
  "a field that the schema lacks": { title: undefined },
  "a field that the type does not have": { project: "z.string()" },
  "a name that the schema lacks": { running: 'z.enum(["running"])' },
  "a name that the type does not have": { running: 'z.enum(["running", "unknown", "paused"])' },
  "a null that the schema refuses": { title: "z.string()" },
  "a null that the type does not have": { calls: "z.number().nullable()" },
  "a field that may be missing": { calls: "z.number().optional()" },
  "another field further inside": { models: "z.array(z.object({ id: z.string(), name: z.string() }))" },
  "a value that is not checked": { title: "z.any()" },
};

// The compiler runs once here and not in a test, because a test has a time limit that a busy machine can exceed.
const messages = await messagesOf([{}, ...Object.values(DRIFTS)]);

test("a schema that fits its type compiles", () => {
  expect(messages[0]).toEqual([]);
});

test.each(Object.keys(DRIFTS).map((drift, index) => [drift, index + 1]))("%s does not compile", (_, index) => {
  expect(messages[index]).toEqual([expect.stringContaining("is not assignable")]);
});

// Each schema stands in a line of its own, by which its messages are found.
async function messagesOf(differences) {
  const schemas = differences.map((difference, index) => {
    const fields = Object.entries({ ...SCHEMA, ...difference }).filter(([, schema]) => schema !== undefined);
    const shape = fields.map(([name, schema]) => `${name}: ${schema}`).join(", ");

    return `export const schema${index} = schemaOf<Answer>()(z.object({ ${shape} }));`;
  });
  const code = `import { schemaOf } from "./schema-of"; import { z } from "./zod"; ${TYPE.replace("\n", " ")}\n${schemas.join("\n")}`;
  const { failed, output } = await runProgram([PROGRAM, PROJECT, FILE, code]);
  if (failed) {
    throw new Error(output);
  }
  const found = JSON.parse(output);

  return schemas.map((_, index) => found.messages.filter((__, message) => found.lines[message] === index + 2));
}
