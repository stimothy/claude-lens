import { Context, Hono } from "hono";

import { SeriesRequest } from "../figures/figures-service";
import { HistoryUnavailableError } from "../history-unavailable-error";
import { ParameterLookup, readCount, readMoment, readPosition } from "./address-parameters";
import { OverviewService } from "./overview-service";
import { UnusableParameterError } from "./unusable-parameter-error";
import { ErrorAnswer, ParameterErrorAnswer, SessionDetails, SessionList, SessionSeries } from "@claude-lens/contract";

const USUAL_SESSIONS = 50;
const MOST_SESSIONS = 100;
const USUAL_POINTS = 500;
const MOST_POINTS = 1000;

// Nobody receives this status. It is the one that other servers write to their logs for a page that has gone.
const PAGE_HAS_GONE = 499;

/** What the pages can ask about sessions. */
export type SessionOverview = Pick<OverviewService, "details" | "list" | "series">;

type Answer = SessionDetails | SessionList | SessionSeries;

/** Answers what the pages ask about sessions: the list of them, one of them, and its calls over time. */
export class OverviewController {
  private readonly overview: SessionOverview;

  /** Takes the service that has the answers. */
  constructor(overview: SessionOverview) {
    this.overview = overview;
  }

  /** The routes `GET /`, `GET /:id` and `GET /:id/series`. */
  routes(): Hono {
    const routes = new Hono();
    routes.get("/", (context: Context): Promise<Response> => answer(context, this.list(context)));
    routes.get("/:id", (context: Context): Promise<Response> => answer(context, this.details(context)));
    routes.get("/:id/series", (context: Context): Promise<Response> => answer(context, this.series(context)));

    return routes;
  }

  private async list(context: Context): Promise<SessionList> {
    const find: ParameterLookup = lookupIn(context);

    return this.overview.list(
      readPosition(find, "before"),
      readCount(find, "limit", USUAL_SESSIONS, MOST_SESSIONS),
      context.req.raw.signal,
    );
  }

  private async details(context: Context): Promise<SessionDetails | null> {
    return this.overview.details(sessionIdIn(context), context.req.raw.signal);
  }

  private async series(context: Context): Promise<SessionSeries | null> {
    const find: ParameterLookup = lookupIn(context);
    const request: SeriesRequest = {
      from: readMoment(find, "from"),
      to: readMoment(find, "to"),
      points: readCount(find, "points", USUAL_POINTS, MOST_POINTS),
    };
    if (request.from !== null && request.to !== null && request.to < request.from) {
      throw new UnusableParameterError("to");
    }

    return this.overview.series(sessionIdIn(context), request, context.req.raw.signal);
  }
}

/**
 * Answers with what was found, or says why there is nothing.
 *
 * @throws Any error that is not foreseen here, which the server answers and logs.
 */
async function answer(context: Context, found: Promise<Answer | null>): Promise<Response> {
  const { signal }: Request = context.req.raw;
  try {
    const result: Answer | null = await found;

    return result === null ? context.json<ErrorAnswer>({ error: "not-found" }, 404) : context.json(result);
  } catch (error: unknown) {
    if (error instanceof UnusableParameterError) {
      return context.json<ParameterErrorAnswer>({ error: "bad-request", parameter: error.parameter }, 400);
    }
    if (error instanceof HistoryUnavailableError) {
      return context.json<ErrorAnswer>({ error: "history-unavailable" }, 503);
    }
    if (signal.aborted && error === signal.reason) {
      return new Response(null, { status: PAGE_HAS_GONE });
    }

    throw error;
  }
}

function lookupIn(context: Context): ParameterLookup {
  return (name: string): string | undefined => context.req.query(name);
}

function sessionIdIn(context: Context): string {
  return context.req.param("id") ?? "";
}
