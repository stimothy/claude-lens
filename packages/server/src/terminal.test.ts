import nodeConsole from "node:console";
import { PassThrough } from "node:stream";
import { expect, test, vi } from "vitest";

import { Terminal, TextOutput } from "./terminal";

// These methods write nothing to the terminal by themselves.
const LEFT_ALONE: ReadonlySet<string> = new Set([
  // Handle failed writes inside of Node.js.
  "_stderrErrorHandler",
  "_stdoutErrorHandler",
  // Make something new, which writes only to a stream that it is given or to a debugger.
  "Console",
  "context",
  "createTask",
  // Speak to a debugger only.
  "profile",
  "profileEnd",
  "timeStamp",
  // Remember something for a later call. A mistake in their use is a warning of Node.js, which the program hears.
  "countReset",
  "groupEnd",
  "time",
]);

/** Keeps what is written to it. */
class MadeUpOutput implements TextOutput {
  readonly written: string[] = [];
  readonly errorListeners: (() => void)[] = [];

  on(_event: "error", listener: () => void): void {
    this.errorListeners.push(listener);
  }

  write(text: string): void {
    this.written.push(text);
  }
}

test("a line goes to the one stream and a warning to the other", (): void => {
  const [output, errorOutput]: [MadeUpOutput, MadeUpOutput] = [new MadeUpOutput(), new MadeUpOutput()];
  const terminal = new Terminal(output, errorOutput);

  terminal.say("The oven is on.");
  terminal.warn("The oven is hot.");

  expect(output.written).toEqual(["The oven is on.\n"]);
  expect(errorOutput.written).toEqual(["The oven is hot.\n"]);
});

test("an error is written in its closed form", (): void => {
  const errorOutput = new MadeUpOutput();

  new Terminal(new MadeUpOutput(), errorOutput).report(new TypeError("SECRET"));

  expect(errorOutput.written).toEqual([expect.stringMatching(/^TypeError: <withheld>\n {4}at [^]*\n$/)]);
  expect(errorOutput.written.join("")).not.toContain("SECRET");
});

test("every method of the console of Node.js is either taken over or known to write nothing", (): void => {
  const names: string[] = Object.getOwnPropertyNames(nodeConsole).filter(
    (name: string): boolean => typeof Reflect.get(nodeConsole, name) === "function",
  );
  const console: Console = { ...nodeConsole };

  new Terminal(new MadeUpOutput(), new MadeUpOutput()).takeOver(console);

  const notTakenOver: string[] = names.filter(
    (name: string): boolean => Reflect.get(console, name) === Reflect.get(nodeConsole, name) || !(name in console),
  );
  expect(new Set(notTakenOver)).toEqual(LEFT_ALONE);
});

test("nothing that is written to a console reaches its streams, and only an error is told in its closed form", (): void => {
  const streams: PassThrough = new PassThrough();
  const console: Console = new nodeConsole.Console(streams, streams);
  const [output, errorOutput]: [MadeUpOutput, MadeUpOutput] = [new MadeUpOutput(), new MadeUpOutput()];
  vi.spyOn(process, "emitWarning").mockReturnValue(undefined);

  new Terminal(output, errorOutput).takeOver(console);
  console.assert(true, "SECRET");
  for (const method of Object.keys(console).filter((name: string): boolean => name !== "Console")) {
    const write: unknown = Reflect.get(console, method);
    if (typeof write === "function") {
      Reflect.apply(write, console, method === "assert" ? [false, "SECRET"] : ["SECRET"]);
    }
  }
  console.log();
  console.error(new RangeError("SECRET"), { flour: "SECRET" });
  vi.restoreAllMocks();

  expect(streams.read()).toBeNull();
  expect(output.written).toEqual([]);
  expect(errorOutput.written).toContain(
    "Something of the type string was written with console.log, and is not shown.\n",
  );
  expect(errorOutput.written).toHaveLength(16 + 3);
  expect(errorOutput.written.slice(-3)).toEqual([
    "Something was written with console.log.\n",
    expect.stringMatching(/^RangeError: <withheld>\n/),
    "Something of the type object was written with console.error, and is not shown.\n",
  ]);
  expect(errorOutput.written.join("")).not.toContain("SECRET");
});

test("a value that cannot even be looked at is held back", (): void => {
  const errorOutput = new MadeUpOutput();
  const console: Console = new nodeConsole.Console(new PassThrough());
  const unreadable: object = new Proxy(
    {},
    {
      getPrototypeOf: (): never => {
        throw new Error("SECRET");
      },
    },
  );

  new Terminal(new MadeUpOutput(), errorOutput).takeOver(console);
  console.log(unreadable);

  expect(errorOutput.written).toEqual([expect.stringContaining("<withheld>")]);
});

test("a write that fails is dropped, whether the stream throws or reports it", (): void => {
  const closed: MadeUpOutput = new MadeUpOutput();
  vi.spyOn(closed, "write").mockImplementation((): never => {
    throw new Error("The stream is closed.");
  });
  const [output, errorOutput]: PassThrough[] = [new PassThrough(), new PassThrough()] as const;
  const terminal = new Terminal(output, errorOutput);

  terminal.dropFailedWrites();

  expect((): void => new Terminal(closed, closed).say("The oven is on.")).not.toThrow();
  // An error that nobody listens for would be thrown here.
  expect((): boolean => output.emit("error", new Error("Nobody reads."))).not.toThrow();
  expect((): boolean => errorOutput.emit("error", new Error("Nobody reads."))).not.toThrow();
});
