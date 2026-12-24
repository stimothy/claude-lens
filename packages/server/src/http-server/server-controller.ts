import { Context, Hono } from "hono";

import { ServerHealth, StopAnswer } from "@claude-lens/contract";

/** Answers what is about the server itself: whether it runs, and the wish that it stops. */
export class ServerController {
  private readonly health: ServerHealth;
  private readonly requestStop: () => void;

  /** Takes what to tell about the server, and what lets its owner know that it should stop. */
  constructor(health: ServerHealth, requestStop: () => void) {
    this.health = health;
    this.requestStop = requestStop;
  }

  /** The routes `GET /health` and `POST /stop`. */
  routes(): Hono {
    const routes = new Hono();
    routes.get("/health", (context: Context): Response => context.json(this.health));
    routes.post("/stop", (context: Context): Response => this.stop(context));

    return routes;
  }

  private stop(context: Context): Response {
    this.requestStop();

    return context.json<StopAnswer>({ stopping: true }, 202);
  }
}
