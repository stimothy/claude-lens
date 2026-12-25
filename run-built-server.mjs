// Runs the built server for check-built-server.mjs, in a home folder that the check has made for it. It is no way to use
// the tool: it takes any free port, and ends as soon as the check is gone.

import console from "node:console";
import { createRequire } from "node:module";
import process from "node:process";

const [entry, homeFolder] = process.argv.slice(2);
if (entry === undefined || homeFolder === undefined) {
  throw new Error("Name the built entry file of the server and a home folder made for it.");
}

// The check holds the other end of this pipe, so it closes when the check ends, however that happens. The server does
// not do this by itself: one that runs in the background has no input, and would end at once.
process.stdin.on("end", () => process.exit(1));

// Does on demand what other code in the process of the server could do, now or later.
process.stdin.setEncoding("utf8").on("data", (wishes) => {
  for (const wish of wishes.split(" ")) {
    if (wish === "write") {
      console.log("SECRET");
      process.emitWarning("SECRET");
    } else if (wish === "fail") {
      throw new TypeError("SECRET");
    } else if (wish === "stop") {
      process.kill(process.pid, "SIGTERM");
    }
  }
});

// Loads the server as the command line is going to load it.
const { runServer } = createRequire(import.meta.url)(entry);
await runServer(homeFolder, { port: 0 });
