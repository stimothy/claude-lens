// Checks the types of a file that does not exist, as if it stood in a project beside the files that are there. It is
// the part of web-types.test.mjs and contract-schemas.test.mjs that runs the compiler, and it prints the messages for the
// made-up file, the line of each, and the names of all files that the compiler has read:
//
//   node check-made-up-file.mjs <path of the tsconfig file> <path of the made-up file, from the project> <its code>

import console from "node:console";
import { dirname, join } from "node:path";
import process from "node:process";
import typescript from "typescript";

const [project, path, code] = process.argv.slice(2);
const file = join(dirname(project), path);

const { config } = typescript.readConfigFile(project, typescript.sys.readFile);
const { fileNames, options } = typescript.parseJsonConfigFileContent(config, typescript.sys, dirname(project));
const host = typescript.createCompilerHost(options);
const { getSourceFile } = host;
host.getSourceFile = (name, ...rest) =>
  name === file ? typescript.createSourceFile(name, code, options.target) : getSourceFile(name, ...rest);
const program = typescript.createProgram([...fileNames, file], options, host);

const madeUpFile = program.getSourceFile(file);
const problems = program.getSemanticDiagnostics(madeUpFile);
const messages = problems.map(({ messageText }) => typescript.flattenDiagnosticMessageText(messageText, "\n"));
const lines = problems.map(({ start }) => madeUpFile.getLineAndCharacterOfPosition(start).line + 1);
const files = program.getSourceFiles().map(({ fileName }) => fileName);
console.log(JSON.stringify({ messages, lines, files }));
