/** Why the server gave no good answer. Any other error that a request ends with is a mistake in the app. */
export abstract class ApiError extends Error {}

/** The server cannot read its history for now. The same request can succeed later. */
export class HistoryUnavailableError extends ApiError {
  /** What the console shows before the message, in place of the general "Error". */
  override name = "HistoryUnavailableError";

  /** Takes nothing, because the server says no more than this. */
  constructor() {
    super("The server cannot read its history at the moment.");
  }
}

/** The server failed at the request and has written the reason to its output. The same request most likely fails again. */
export class ServerFailureError extends ApiError {
  /** What the console shows before the message, in place of the general "Error". */
  override name = "ServerFailureError";

  /** Takes nothing, because the server says no more than this. */
  constructor() {
    super("The server failed to answer.");
  }
}

/** The server does not know the place in a list that it was asked for, such as when the address was typed by hand. */
export class UnknownPlaceError extends ApiError {
  /** What the console shows before the message, in place of the general "Error". */
  override name = "UnknownPlaceError";

  /** Takes nothing, because the server does not repeat the place. */
  constructor() {
    super("The server does not know the place in the list.");
  }
}

/** The server answered with something that this page does not know, such as after an update of only one of the two. */
export class UnexpectedAnswerError extends ApiError {
  /** What the console shows before the message, in place of the general "Error". */
  override name = "UnexpectedAnswerError";

  /** Takes the status of the answer, and what was wrong with its content as the cause. */
  constructor(status: number, options?: ErrorOptions) {
    super(`The server gave an answer with the status ${status} that this page does not know.`, options);
  }
}

/** No answer came, such as when the server has stopped. */
export class NoAnswerError extends ApiError {
  /** What the console shows before the message, in place of the general "Error". */
  override name = "NoAnswerError";

  /** Takes the error of the browser as the cause. */
  constructor(options: ErrorOptions) {
    super("The server gave no answer.", options);
  }
}
