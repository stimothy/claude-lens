import { shortNameOrWithheld, WITHHELD } from "./short-name";

// Enough to reach the failure of the system below two errors that wrap it, and an end for causes that form a circle.
const MOST_CAUSES = 3;

// What stands before the message at the top of a stack: the name of the error, and at times its code. Node.js leaves out
// the colon when there is no message, and a tool that maps the places to the source does not.
const NAME_IN_STACK = /^[A-Za-z0-9_$.]+(?: \[[A-Z0-9_]+\])?(?:: )?$/;

// A frame names a function in most cases and always a place, which is a line of a file or of Node.js itself.
const FRAME =
  /^ {4}at (?:(?<functionName>.+?) \()?(?<place>(?:file:\/\/|\/|[A-Za-z]:\\|node:)[^\n]*:\d+:\d+|<anonymous>|index \d+)\)?$/;

const CALL_PREFIX = /^(?:async |new )+/;

/** Stands for an error that cannot even be looked at, because reading it throws another one. */
const WITHHELD_PART: ClosedErrorPart = {
  errorClass: WITHHELD,
  code: null,
  sqlite: null,
  message: null,
  frames: [WITHHELD],
};

/** What SQLite itself says about a failure. Unlike the message of the error, it quotes nothing of what was saved. */
export interface SqliteFailure {
  /** Which failure it was, such as 5 for a database that is locked. */
  number: number;
  /** The fixed words that SQLite has for the number. */
  words: string;
}

/** What may be shown of one error: nothing that can quote a session. */
export interface ClosedErrorPart {
  /** The class of the error, such as `TypeError`, or the type of a thrown value that is no error. */
  errorClass: string;
  /** What the thrower calls the failure, such as `ENOSPC`, or `null` when it gave no such name. */
  code: string | null;
  /** What SQLite says, or `null` for an error that does not come from it. */
  sqlite: SqliteFailure | null;
  /** What the error says, or `null` unless its class is known to quote nothing of a session. */
  message: string | null;
  /** Where the error was thrown, the innermost call first. */
  frames: string[];
}

/** What may be shown of an error with its causes. Every part is closed by its own class. */
export interface ClosedError extends ClosedErrorPart {
  /** The cause of the error, then the cause of that, and so on. */
  causes: ClosedErrorPart[];
  /** Whether there are more causes than are told here. */
  hasMoreCauses: boolean;
}

/** A class of errors whose message is known to quote nothing of a session. */
export type QuietErrorClass = abstract new (...values: never[]) => Error;

/** Turns something that was thrown into what may be shown of it. */
export type ErrorDisclosure = (error: unknown) => ClosedError;

/** Tells the person who started the server of an error, in its closed form. It never throws. */
export type ErrorReport = (error: unknown) => void;

/**
 * Makes the one function through which every error passes before it is shown or logged. That function never throws, because
 * the error that it was given would then be lost. What cannot be read of an error is held back.
 */
export function disclosureOf(quietErrors: readonly QuietErrorClass[]): ErrorDisclosure {
  return (error: unknown): ClosedError => {
    const causes: ClosedErrorPart[] = causesOf(error, quietErrors);

    return {
      ...closedPart(error, quietErrors),
      causes: causes.slice(0, MOST_CAUSES),
      hasMoreCauses: causes.length > MOST_CAUSES,
    };
  };
}

/** Writes a closed error the way that Node.js writes an error, with a mark in the place of what is held back. */
export function textOfError(error: ClosedError): string {
  return [textOfPart(error), ...textsOfCauses(error)].join("\n");
}

/** Writes the causes of a closed error in the same way, for whoever tells the error itself in other words. */
export function textsOfCauses({ causes, hasMoreCauses }: ClosedError): string[] {
  return [
    ...causes.map((cause: ClosedErrorPart): string => `Caused by ${textOfPart(cause)}`),
    ...(hasMoreCauses ? ["Caused by more errors, which are not shown."] : []),
  ];
}

/** Names the class of an error, or the type of a thrown value that is none. It quotes nothing of what the error says. */
export function classOf(error: unknown): string {
  try {
    if (!(error instanceof Error)) {
      return typeof error;
    }
    // The property `name` of the error itself is a text that anybody can set. That of its class can be something else.
    const name: unknown = error.constructor.name;

    return typeof name === "string" ? shortNameOrWithheld(name) : WITHHELD;
  } catch {
    return WITHHELD;
  }
}

function closedPart(error: unknown, quietErrors: readonly QuietErrorClass[]): ClosedErrorPart {
  try {
    return readPart(error, quietErrors);
  } catch {
    return WITHHELD_PART;
  }
}

function readPart(error: unknown, quietErrors: readonly QuietErrorClass[]): ClosedErrorPart {
  const isQuiet: boolean = quietErrors.some((quietError: QuietErrorClass): boolean => error instanceof quietError);

  return {
    errorClass: classOf(error),
    code: error instanceof Error ? codeOf(error) : null,
    sqlite: error instanceof Error ? sqliteFailureOf(error) : null,
    message: isQuiet && error instanceof Error ? textOrNull(error.message) : null,
    frames: error instanceof Error ? framesOf(error) : [],
  };
}

/**
 * Closes the causes up to the first one that is too deep, so that the caller sees that there are more. A cause that cannot
 * be read ends them.
 */
function causesOf(error: unknown, quietErrors: readonly QuietErrorClass[]): ClosedErrorPart[] {
  const causes: ClosedErrorPart[] = [];
  try {
    let current: unknown = error;
    while (current instanceof Error && causes.length <= MOST_CAUSES) {
      current = current.cause;
      if (current === undefined) {
        break;
      }
      causes.push(closedPart(current, quietErrors));
    }
  } catch {
    causes.push(WITHHELD_PART);
  }

  return causes;
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function codeOf(error: Error): string | null {
  return "code" in error && typeof error.code === "string" ? shortNameOrWithheld(error.code) : null;
}

function sqliteFailureOf(error: Error): SqliteFailure | null {
  const isFromSqlite: boolean = "code" in error && error.code === "ERR_SQLITE_ERROR";

  return isFromSqlite &&
    "errcode" in error &&
    typeof error.errcode === "number" &&
    "errstr" in error &&
    typeof error.errstr === "string"
    ? { number: error.errcode, words: error.errstr }
    : null;
}

/**
 * Takes the frames off the stack of an error. The stack begins with the message, which can have several lines and can look
 * like a frame itself. Only when the message is cut off exactly is the rest known to be frames.
 */
function framesOf(error: Error): string[] {
  const message: string | null = textOrNull(error.message);
  // The stack is a text by its type, and yet anybody can put something else there.
  const stack: unknown = error.stack;
  if (stack === undefined) {
    return [];
  }
  if (typeof stack !== "string" || message === null) {
    return [WITHHELD];
  }
  const cutOff: string = message === "" ? "" : `: ${message}`;
  const start: number = stack.indexOf(`${cutOff}\n`);
  if (start === -1 || !NAME_IN_STACK.test(stack.slice(0, start))) {
    return [WITHHELD];
  }

  return stack
    .slice(start + cutOff.length + 1)
    .split("\n")
    .map(closedFrame);
}

function closedFrame(line: string): string {
  const { functionName, place }: Record<string, string | undefined> = FRAME.exec(line)?.groups ?? {};
  if (place === undefined) {
    return WITHHELD;
  }

  return functionName === undefined
    ? place
    : `${shortNameOrWithheld(functionName.replace(CALL_PREFIX, ""))} (${place})`;
}

function textOfPart({ errorClass, code, sqlite, message, frames }: ClosedErrorPart): string {
  const details: string[] = [
    ...(code === null ? [] : [`code ${code}`]),
    ...(sqlite === null ? [] : [`SQLite ${sqlite.number}: ${sqlite.words}`]),
  ];
  const inBrackets: string = details.length === 0 ? "" : ` (${details.join(", ")})`;

  return [
    `${errorClass}${inBrackets}: ${message ?? WITHHELD}`,
    ...frames.map((frame: string): string => `    at ${frame}`),
  ].join("\n");
}
