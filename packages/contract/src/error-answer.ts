/**
 * Why the server gave no other answer: a route failed, a change did not say that it is JSON, nothing stands at the path,
 * or the body was too large.
 */
export type ErrorCode = "internal-error" | "json-only" | "not-found" | "too-large";

/** What the server answers in JSON when it cannot do what was asked. Some refusals are a plain text instead. */
export interface ErrorAnswer {
  /** The reason, which names nothing of the user. */
  error: ErrorCode;
}
