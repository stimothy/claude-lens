import { Context, Hono } from "hono";

import { EventHub, StreamRefusal } from "./event-hub";
import { ErrorAnswer } from "@claude-lens/contract";

const HEADERS: Record<string, string> = { "Content-Type": "text/event-stream" };

/** What tells the pages of changes. */
export type OpensStreams = Pick<EventHub, "open">;

/** Lets a page listen to what changes. */
export class EventController {
  private readonly hub: OpensStreams;

  /** Takes what tells of the changes. */
  constructor(hub: OpensStreams) {
    this.hub = hub;
  }

  /** The route `GET /`. */
  routes(): Hono {
    const routes = new Hono();
    routes.get("/", (context: Context): Promise<Response> => this.listen(context));

    return routes;
  }

  private async listen(context: Context): Promise<Response> {
    if (context.req.method === "HEAD") {
      // The answer has no body, so nobody would ever read or end the stream.
      return new Response(null, { headers: HEADERS });
    }
    const opened: ReadableStream<Uint8Array> | StreamRefusal = await this.hub.open(context.req.raw.signal);

    return typeof opened === "string"
      ? context.json<ErrorAnswer>({ error: opened }, 503)
      : new Response(opened, { headers: HEADERS });
  }
}
