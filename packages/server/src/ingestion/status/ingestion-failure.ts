import { HistoryRefusalError, HistoryUnavailableError } from "../../sessions";
import { ProgressMismatchError } from "../sections/progress-mismatch-error";

/** The errors whose message is known to quote nothing of a session. That of any other error is never shown. */
const ERRORS_THAT_QUOTE_NOTHING = [HistoryRefusalError, HistoryUnavailableError, ProgressMismatchError] as const;

/**
 * Something that went wrong while the transcripts were read, for whoever looks at the status.
 *
 * It ends on a page and in a log, and an error can quote what a session says. It therefore holds the message only of an
 * error that is known to quote nothing.
 */
export interface IngestionFailure {
  /** The class of the error, such as `HistoryUnavailableError`, or the type of a thrown value that is no error. */
  errorClass: string;
  /** What the thrower calls the failure, such as the number that SQLite gives it, or `null` when it gave no such name. */
  code: string | null;
  /** What the error says, or `null` when it could quote a session. */
  message: string | null;
  /** When it happened. */
  time: Date;
}

/** Keeps of an error what may be shown. */
export function failureFrom(error: unknown, time: Date): IngestionFailure {
  if (!(error instanceof Error)) {
    return { errorClass: classOf(error), code: null, message: null, time };
  }
  const quotesNothing: boolean = ERRORS_THAT_QUOTE_NOTHING.some(
    (quietError: (typeof ERRORS_THAT_QUOTE_NOTHING)[number]): boolean => error instanceof quietError,
  );

  return {
    errorClass: classOf(error),
    code: "code" in error && typeof error.code === "string" ? error.code : null,
    message: quotesNothing ? error.message : null,
    time,
  };
}

/** Names the class of an error, or the type of a thrown value that is none. It quotes nothing of what the error says. */
export function classOf(error: unknown): string {
  // The property `name` of an error is a text that anybody can set.
  return error instanceof Error ? error.constructor.name : typeof error;
}
