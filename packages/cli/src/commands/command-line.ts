import { parseArgs, ParseArgsConfig } from "node:util";

import { CheckedPort, checkPort } from "@claude-lens/server";

const OPTIONS = { help: { type: "boolean" }, port: { type: "string" } } satisfies ParseArgsConfig["options"];
const WHOLE_NUMBER = /^\d+$/;

/** What a person wants of the server. */
export type ServerWish =
  /** The port holds for this start only. At 0 the system chooses one, and `undefined` leaves it to the settings. */
  { command: "start"; port: number | undefined } | { command: "status" } | { command: "stop" };

/** What a person has asked for, or that it is nothing the tool can do. */
export type Wish =
  | ServerWish
  | { command: "help" }
  /** The problem is a whole sentence, or `null` when no command was named. */
  | { command: "none"; problem: string | null };

/** Reads what stands behind `claude-lens` on the command line. */
export function readCommandLine(words: string[]): Wish {
  const notUnderstood: Wish = {
    command: "none",
    problem: words.length === 0 ? null : `claude-lens does not understand "${words.join(" ")}".`,
  };
  let values: { help?: boolean; port?: string };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({ args: words, options: OPTIONS, allowPositionals: true }));
  } catch {
    // An option that does not exist, or one that lacks its value or has one too many.
    return notUnderstood;
  }
  if (values.help === true) {
    return { command: "help" };
  }
  const [command, ...rest]: string[] = positionals;
  if (rest.length > 0) {
    return notUnderstood;
  }
  if (command === "start") {
    return start(values.port);
  }

  return (command === "status" || command === "stop") && values.port === undefined ? { command } : notUnderstood;
}

function start(text: string | undefined): Wish {
  if (text === undefined || text === "0") {
    return { command: "start", port: text === undefined ? undefined : 0 };
  }
  const { port, problem }: CheckedPort = checkPort(WHOLE_NUMBER.test(text) ? Number(text) : text);

  return problem === null
    ? { command: "start", port }
    : { command: "none", problem: `The option --port ${problem}. With 0, the system chooses a free port.` };
}
