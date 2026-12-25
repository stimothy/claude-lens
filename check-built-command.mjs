// Checks that the command claude-lens runs what npm run build has made. It runs as part of npm run test:build, and
// built-command.mjs says what it does.

import console from "node:console";
import process from "node:process";

import { checkBuiltCommand } from "./built-command.mjs";

// The linter knows only what a file imports, and Node.js has no module for this one.
const { AbortController } = globalThis;

// A signal would end this program at once, and leave the server that the command has put in the background. A second one
// changes nothing, because one Ctrl and C can arrive twice, from the terminal and from npm.
const interruption = new AbortController();
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => interruption.abort(new Error(`The check was ended by ${signal}.`)));
}

await checkBuiltCommand({ project: process.cwd(), interruption: interruption.signal });
console.log("The built command starts the server, tells its status and stops it.");
