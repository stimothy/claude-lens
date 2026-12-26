import { ERROR_ANSWER } from "./answers/error-answer-schema";
import { PARAMETER_ERROR_ANSWER } from "./answers/parameter-error-answer-schema";
import { READING_STATE } from "./answers/reading-state-schema";
import { SESSION_DETAILS } from "./answers/session-details-schema";
import { SESSION_LIST } from "./answers/session-list-schema";
import { SESSION_SERIES } from "./answers/session-series-schema";
import { SETTINGS_OVERVIEW } from "./answers/settings-overview-schema";
import { STOP_ANSWER } from "./answers/stop-answer-schema";
import { z } from "./answers/zod";
import { Api, SeriesQuestion, SessionListPlace } from "./api";
import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "./api-errors";
import {
  ReadingState,
  SessionDetails,
  SessionList,
  SessionSeries,
  SettingsOverview,
  StopAnswer,
} from "@claude-lens/contract";

const GOOD = 200;
const AGREED = 202;
// The server refuses a change that does not say that it is JSON, also when it has no content.
const A_CHANGE: RequestInit = { method: "POST", headers: { "Content-Type": "application/json" } };

/** Sends a request to an address and gives back what came, as the `fetch` of the browser does. */
export type SendRequest = (address: string, options?: RequestInit) => Promise<Response>;

interface ReceivedAnswer {
  status: number;
  text: string;
}

/** Reaches the server that the page came from. */
export class HttpApi implements Api {
  private readonly send: SendRequest;

  /** Uses the browser itself to send requests, unless a test hands in something else. */
  constructor(
    send: SendRequest = (address: string, options?: RequestInit): Promise<Response> => fetch(address, options),
  ) {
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

  /** @inheritDoc */
  async session(id: string): Promise<SessionDetails | null> {
    return contentOfKnown(await this.receive(addressOf(id)), SESSION_DETAILS);
  }

  /** @inheritDoc */
  async series({ id, points }: SeriesQuestion): Promise<SessionSeries | null> {
    return contentOfKnown(await this.receive(`${addressOf(id)}/series?points=${points}`), SESSION_SERIES);
  }

  /** @inheritDoc */
  async reading(): Promise<ReadingState> {
    return goodContentOf(await this.receive("/api/reading"), READING_STATE);
  }

  /** @inheritDoc */
  async settings(): Promise<SettingsOverview> {
    return goodContentOf(await this.receive("/api/settings"), SETTINGS_OVERVIEW);
  }

  /** @inheritDoc */
  async stop(): Promise<StopAnswer> {
    return goodContentOf(await this.receive("/api/stop", A_CHANGE), STOP_ANSWER, AGREED);
  }

  /**
   * Waits for the whole answer.
   *
   * @throws {@link NoAnswerError} if there is none or it breaks off.
   */
  private async receive(address: string, options?: RequestInit): Promise<ReceivedAnswer> {
    try {
      const response: Response = await this.send(address, options);

      return { status: response.status, text: await response.text() };
    } catch (error: unknown) {
      throw new NoAnswerError({ cause: error });
    }
  }
}

function addressOf(id: string): string {
  return `/api/sessions/${encodeURIComponent(id)}`;
}

/** Reads what was asked for of a session, or gives `null` when the server does not know the session. */
function contentOfKnown<Content>(answer: ReceivedAnswer, schema: z.ZodType<Content>): Content | null {
  return answer.status === 404 && contentOf(answer, ERROR_ANSWER).error === "not-found"
    ? null
    : goodContentOf(answer, schema);
}

/**
 * Reads what was asked for, or says why it did not come.
 *
 * @throws {@link ServerFailureError} {@link HistoryUnavailableError} {@link UnexpectedAnswerError}
 */
function goodContentOf<Content>(
  answer: ReceivedAnswer,
  schema: z.ZodType<Content>,
  goodStatus: number = GOOD,
): Content {
  if (answer.status === 500) {
    throw new ServerFailureError();
  }
  if (answer.status === 503 && contentOf(answer, ERROR_ANSWER).error === "history-unavailable") {
    throw new HistoryUnavailableError();
  }
  if (answer.status !== goodStatus) {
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
