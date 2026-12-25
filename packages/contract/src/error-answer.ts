/**
 * Why the server gave no other answer: the history cannot be used for now, a route failed, a change did not say that it is
 * JSON, nothing stands at the path, the body was too large, the server is about to end, or too many pages listen to it.
 */
export type ErrorCode =
  "history-unavailable" | "internal-error" | "json-only" | "not-found" | "stopping" | "too-large" | "too-many-streams";

/** What the server answers in JSON when it cannot do what was asked. Some refusals are a plain text instead. */
export interface ErrorAnswer {
  /** The reason, which names nothing of the user. */
  error: ErrorCode;
}

/** What the server answers when it cannot use a parameter in the address of a request. */
export interface ParameterErrorAnswer {
  /** Always the same, which tells this answer from the other errors. */
  error: "bad-request";
  /** The name of the parameter. Its value is not repeated. */
  parameter: string;
}
