// Holds the type check of the web app to what docs/design/0010-web-app.md says: its own code runs in a browser, so it
// does not know the types of Node.js, which the stories and the tests bring in.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import typescript from "typescript";
import { expect, test } from "vitest";

const WEB_APP = join(import.meta.dirname, "packages/web");
const PROJECT = "tsconfig.build.json";

test("the type check covers the web app's own code without its stories and tests", () => {
  const { scripts } = JSON.parse(readFileSync(join(WEB_APP, "package.json"), "utf8"));

  expect(scripts.typecheck).toBe(`tsc --project tsconfig.json && tsc --project ${PROJECT}`);
});

test("the web app's own code knows the types of the browser and not those of Node.js", () => {
  const file = join(WEB_APP, "src/made-up.ts");
  const code = "document.title; process.cwd(); Buffer.from([]); __dirname;";

  const messages = messagesOf(file, code);

  expect(messages).toEqual([
    expect.stringContaining("'process'"),
    expect.stringContaining("'Buffer'"),
    expect.stringContaining("'__dirname'"),
  ]);
});

function messagesOf(file, code) {
  const { config } = typescript.readConfigFile(join(WEB_APP, PROJECT), typescript.sys.readFile);
  const { fileNames, options } = typescript.parseJsonConfigFileContent(config, typescript.sys, WEB_APP);
  const host = typescript.createCompilerHost(options);
  const { getSourceFile } = host;
  host.getSourceFile = (name, ...rest) =>
    name === file ? typescript.createSourceFile(name, code, options.target) : getSourceFile(name, ...rest);
  const program = typescript.createProgram([...fileNames, file], options, host);

  return program
    .getSemanticDiagnostics(program.getSourceFile(file))
    .map(({ messageText }) => typescript.flattenDiagnosticMessageText(messageText, "\n"));
}
