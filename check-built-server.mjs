// Checks that what npm run build has made of the server starts, answers and stops. It runs as part of npm run test:build,
// and built-server.mjs says what it asks.

import console from "node:console";
import process from "node:process";

import { checkBuiltServer } from "./built-server.mjs";

await checkBuiltServer({ project: process.cwd() });
console.log("The built server starts, shows the web app, reads a transcript, writes nothing of it and stops.");
