import { parseArgs, ParseArgsConfig } from "node:util";

import { CheckedPort, checkPort } from "@claude-lens/server";

const OPTIONS = {
  detached: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  port: { type: "string" },
} satisfies ParseArgsConfig["options"];
// These take no option of their own.
const PLAIN_COMMANDS = ["open", "status", "stop"] as const;
const WHOLE_NUMBER = /^\d+$/;

/** What a person wants of the server. */
export type ServerWish =
  | { command: (typeof PLAIN_COMMANDS)[number] }
  | {
      command: "start";
      /** Whether the server runs in the background and not in this terminal. */
      detached: boolean;
      /** The port for this start only. At 0 the system chooses one, and `undefined` leaves it to the settings. */
      port: number | undefined;
    };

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
  let values: { detached?: boolean; help?: boolean; port?: string };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({ args: words, options: OPTIONS, allowPositionals: true }));
  } catch {
    // An option that does not exist, or one that lacks its value or has one too many.
    return refusalOfPort(words) ?? notUnderstood;
  }
  const [command, ...rest]: string[] = positionals;
  if (values.help === true || command === "help") {
    return { command: "help" };
  }
  if (rest.length > 0) {
    return notUnderstood;
  }
  if (command === "start") {
    return start(values.detached === true, values.port);
  }

  const plainCommand: (typeof PLAIN_COMMANDS)[number] | undefined = PLAIN_COMMANDS.find(
    (name: string): boolean => name === command,
  );

  return plainCommand === undefined || values.detached === true || values.port !== undefined
    ? notUnderstood
    : { command: plainCommand };
}

// parseArgs refuses a port that is missing or begins with a dash before anything has checked it. Without "strict", it hands
// over what stands there, and true when nothing does.
function refusalOfPort(words: string[]): Wish | null {
  const { values, positionals }: { values: { port?: boolean | string }; positionals: string[] } = parseArgs({
    args: words,
    options: OPTIONS,
    allowPositionals: true,
    strict: false,
  });
  const wish: Wish = start(false, values.port === undefined ? undefined : String(values.port));

  return positionals.join(" ") === "start" && wish.command === "none" ? wish : null;
}

function start(detached: boolean, text: string | undefined): Wish {
  if (text === undefined || text === "0") {
    return { command: "start", detached, port: text === undefined ? undefined : 0 };
  }
  const { port, problem }: CheckedPort = checkPort(WHOLE_NUMBER.test(text) ? Number(text) : text);

  return problem === null
    ? { command: "start", detached, port }
    : { command: "none", problem: `The option --port ${problem}. With 0, the system chooses a free port.` };
}
