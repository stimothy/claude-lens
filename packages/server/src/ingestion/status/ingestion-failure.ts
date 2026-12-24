import { ClosedError } from "../../disclosure";

/**
 * Something that went wrong while the transcripts were read, for whoever looks at the status.
 *
 * It ends on a page and in a log, and an error can quote what a session says. It is therefore made of a closed error.
 */
export interface IngestionFailure extends Pick<ClosedError, "code" | "errorClass" | "message"> {
  /** When it happened. */
  time: Date;
}

/** Keeps of a closed error what the status shows: not where it was thrown, nor its causes. */
export function failureFrom({ errorClass, code, message }: ClosedError, time: Date): IngestionFailure {
  return { errorClass, code, message, time };
}
