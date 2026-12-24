// Runs a program of the project for a test. A test file runs programs at its top level, where Vitest holds them to no
// time limit, so a program that never ends would hold up the whole run for good.

import { execFile } from "node:child_process";
import process from "node:process";
import { promisify } from "node:util";

// Only a guard against a program that hangs. No slow machine may reach it: with 200 busy processes on 12 processors, the
// slowest of these programs, the compiler, took 24 seconds.
const LONGEST_RUN_IN_SECONDS = 120;

// Says whether the program ended with an error, and what it said. A program that does not end is stopped and is an error
// here, so that no test takes it for one that has refused something.
export async function runProgram(programAndArguments, { folder, longestRunInSeconds = LONGEST_RUN_IN_SECONDS } = {}) {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, programAndArguments, {
      cwd: folder,
      timeout: longestRunInSeconds * 1000,
      killSignal: "SIGKILL",
    });

    return { failed: false, output: stdout };
  } catch (error) {
    // Node.js also stops a program that says too much, and gives that error a code.
    if (error.killed && error.code === null) {
      throw new Error(
        `The program did not end within ${longestRunInSeconds} seconds and was stopped: ${programAndArguments[0]}`,
        { cause: error },
      );
    }

    return { failed: true, output: error.message };
  }
}
