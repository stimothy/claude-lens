import nodeConsole from "node:console";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { expect, Mock, test, vi } from "vitest";

import { NodeProgram } from "./node-program";

/** The parts of a process that exists only in a test, with a listener for warnings like that of Node.js. */
class MadeUpProcess {
  readonly events = new EventEmitter();
  readonly output = new PassThrough({ encoding: "utf8" });
  readonly errorOutput = new PassThrough({ encoding: "utf8" });
  readonly ownStreams = new PassThrough({ encoding: "utf8" });
  readonly console: Console = new nodeConsole.Console(this.ownStreams, this.ownStreams);
  readonly program: NodeProgram;

  constructor() {
    this.program = new NodeProgram(this);
    this.events.on("warning", (warning: unknown): void => this.console.error(warning));
  }
}

test("the clock of the program never goes back", (): void => {
  const { program }: MadeUpProcess = new MadeUpProcess();

  const first: number = program.now();

  expect(program.now()).toBeGreaterThanOrEqual(first);
  // Counts from the start of the process, so changing the time of the computer does not move it.
  expect(first).toBeLessThan(Date.now() / 2);
});

test("every signal by which a person, a system or a closed terminal ends a program is heard", (): void => {
  const { events, program }: MadeUpProcess = new MadeUpProcess();
  const listener: Mock<() => void> = vi.fn<() => void>();

  program.onSignal(listener);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGINT"]) {
    events.emit(signal);
  }

  expect(listener).toHaveBeenCalledTimes(4);
});

test("lines go to the standard output, and warnings and errors to the standard error", (): void => {
  const { program, output, errorOutput }: MadeUpProcess = new MadeUpProcess();

  program.say("The oven is on.");
  program.warn("The oven is hot.");
  program.report(new TypeError("SECRET"));

  expect(output.read()).toBe("The oven is on.\n");
  expect(errorOutput.read()).toMatch(/^The oven is hot\.\nTypeError: <withheld>\n {4}at /);
});

test("what other code writes to the console is led through the one place", (): void => {
  const { program, console, errorOutput, ownStreams }: MadeUpProcess = new MadeUpProcess();

  program.takeOver(vi.fn());
  console.error(new TypeError("SECRET"));
  console.info("SECRET");

  expect(errorOutput.read()).toMatch(
    /^TypeError: <withheld>\n[^]*\nSomething of the type string was written with console\.info, and is not shown\.\n$/,
  );
  expect(ownStreams.read()).toBeNull();
});

test("a warning of Node.js is written once and in its closed form", (): void => {
  const { program, events, errorOutput, ownStreams }: MadeUpProcess = new MadeUpProcess();
  const heardLater: Mock = vi.fn();

  program.takeOver(vi.fn());
  events.on("warning", heardLater);
  events.emit("warning", Object.assign(new Error("SECRET"), { name: "DeprecationWarning", code: "DEP0040" }));

  expect(errorOutput.read()).toMatch(/^Node\.js warns:\nError \(code DEP0040\): <withheld>\n(?: {4}at .*\n)*$/);
  expect(ownStreams.read()).toBeNull();
  // Only the listeners that were there before are taken off.
  expect(heardLater).toHaveBeenCalledOnce();
});

test.each(["uncaughtException", "unhandledRejection"])("an %s is heard with its error alone", (event: string): void => {
  const { program, events, errorOutput }: MadeUpProcess = new MadeUpProcess();
  const onUncaught: Mock<(error: unknown) => void> = vi.fn();
  const error = new TypeError("SECRET");

  program.takeOver(onUncaught);
  events.emit(event, error, "where it comes from");

  expect(onUncaught.mock.calls).toEqual([[error]]);
  expect(errorOutput.read()).toBeNull();
});

test("a reader of the output that goes away does not end the program", (): void => {
  const { program, output, errorOutput }: MadeUpProcess = new MadeUpProcess();

  program.takeOver(vi.fn());

  // An error of a stream that nobody listens for would be thrown here.
  expect((): boolean => output.emit("error", new Error("Nobody reads."))).not.toThrow();
  expect((): boolean => errorOutput.emit("error", new Error("Nobody reads."))).not.toThrow();
});
