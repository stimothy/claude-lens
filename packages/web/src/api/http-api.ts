import { ERROR_ANSWER } from "./answers/error-answer-schema";
import { PARAMETER_ERROR_ANSWER } from "./answers/parameter-error-answer-schema";
import { SESSION_LIST } from "./answers/session-list-schema";
import { z } from "./answers/zod";
import { Api, SessionListPlace } from "./api";
import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "./api-errors";
import { SessionList } from "@claude-lens/contract";

/** Sends a request to an address and gives back what came, as the `fetch` of the browser does. */
export type SendRequest = (address: string) => Promise<Response>;

interface ReceivedAnswer {
  status: number;
  text: string;
}

/** Reaches the server that the page came from. */
export class HttpApi implements Api {
  private readonly send: SendRequest;

  /** Uses the browser itself to send requests, unless a test hands in something else. */
  constructor(send: SendRequest = (address: string): Promise<Response> => fetch(address)) {
    this.send = send;
  }

  /** @inheritDoc */
  async sessions({ before, limit }: SessionListPlace): Promise<SessionList> {
    const parameters = new URLSearchParams({ limit: String(limit) });
    if (before !== null) {
      parameters.set("before", before);
    }

    const answer: ReceivedAnswer = await this.receive(`/api/sessions?${parameters.toString()}`);
    if (answer.status === 400 && contentOf(answer, PARAMETER_ERROR_ANSWER).parameter === "before") {
      throw new UnknownPlaceError();
    }

    return goodContentOf(answer, SESSION_LIST);
  }

  /**
   * Waits for the whole answer.
   *
   * @throws {@link NoAnswerError} if there is none or it breaks off.
   */
  private async receive(address: string): Promise<ReceivedAnswer> {
    try {
      const response: Response = await this.send(address);

      return { status: response.status, text: await response.text() };
    } catch (error: unknown) {
      throw new NoAnswerError({ cause: error });
    }
  }
}

/**
 * Reads what was asked for, or says why it did not come.
 *
 * @throws {@link ServerFailureError} {@link HistoryUnavailableError} {@link UnexpectedAnswerError}
 */
function goodContentOf<Content>(answer: ReceivedAnswer, schema: z.ZodType<Content>): Content {
  if (answer.status === 500) {
    throw new ServerFailureError();
  }
  if (answer.status === 503 && contentOf(answer, ERROR_ANSWER).error === "history-unavailable") {
    throw new HistoryUnavailableError();
  }
  if (answer.status !== 200) {
    throw new UnexpectedAnswerError(answer.status);
  }

  return contentOf(answer, schema);
}

/**
 * Reads and checks the content of an answer.
 *
 * @throws {@link UnexpectedAnswerError} if it is no JSON or not what the schema says.
 */
function contentOf<Content>({ status, text }: ReceivedAnswer, schema: z.ZodType<Content>): Content {
  try {
    return schema.parse(JSON.parse(text));
  } catch (error: unknown) {
    throw new UnexpectedAnswerError(status, { cause: error });
  }
}
