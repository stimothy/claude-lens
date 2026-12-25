// Checks that the command claude-lens runs what npm run build has made. It runs as part of npm run test:build, and
// built-command.mjs says what it does.

import console from "node:console";
import process from "node:process";

import { checkBuiltCommand } from "./built-command.mjs";

await checkBuiltCommand({ project: process.cwd() });
console.log("The built command starts the server, tells its status and stops it.");
