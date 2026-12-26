import { Context, Hono } from "hono";

import { SettingsService } from "./settings-service";
import { SettingsOverview } from "@claude-lens/contract";

/** Tells the page for the settings what it shows and does not set. */
export class SettingsController {
  private readonly settings: Pick<SettingsService, "overview">;

  /** Takes what looks at the files. */
  constructor(settings: Pick<SettingsService, "overview">) {
    this.settings = settings;
  }

  /** The route `GET /`. */
  routes(): Hono {
    const routes = new Hono();
    routes.get("/", async (context: Context): Promise<Response> =>
      context.json<SettingsOverview>(await this.settings.overview()),
    );

    return routes;
  }
}
