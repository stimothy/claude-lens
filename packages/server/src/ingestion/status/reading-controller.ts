import { Context, Hono } from "hono";

import { IngestionService } from "../ingestion-service";
import { readingStateOf } from "./reading-state";
import { ReadingState } from "@claude-lens/contract";

/** Tells the pages how the reading of the transcripts goes. */
export class ReadingController {
  private readonly ingestion: Pick<IngestionService, "status">;

  /** Takes what reads the transcripts. */
  constructor(ingestion: Pick<IngestionService, "status">) {
    this.ingestion = ingestion;
  }

  /** The route `GET /`. */
  routes(): Hono {
    const routes = new Hono();
    routes.get("/", (context: Context): Response =>
      context.json<ReadingState>(readingStateOf(this.ingestion.status())),
    );

    return routes;
  }
}
