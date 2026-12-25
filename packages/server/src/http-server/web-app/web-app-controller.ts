import { Context, Hono } from "hono";
import { getMimeType } from "hono/utils/mime";

import { FileContent } from "../build/built-files";
import { PAGE_PATH, WebApp } from "./web-app";
import { ErrorAnswer } from "@claude-lens/contract";

const FOLDER_OF_NAMED_BY_CONTENT = "/assets/";
const KEPT_FOR_A_YEAR = "public, max-age=31536000, immutable";
const NOT_BUILT = "The web app is not built. Stop claude-lens, run npm run build, and start it again.";

/** Answers with the files of the built web app, and with its page for every address that is no file. */
export class WebAppController {
  private readonly webApp: WebApp | null;

  /** Takes the web app, or `null` if there is no whole build of it. */
  constructor(webApp: WebApp | null) {
    this.webApp = webApp;
  }

  /** One route for every path. Which paths belong to the web app is decided by what stands before it. */
  routes(): Hono {
    const routes = new Hono();
    routes.get("*", (context: Context): Response => this.show(context));

    return routes;
  }

  private show(context: Context): Response {
    if (this.webApp === null) {
      return context.text(NOT_BUILT, 503);
    }
    const { files, policy }: WebApp = this.webApp;
    const { path }: { path: string } = context.req;
    const namedByContent: boolean = path.startsWith(FOLDER_OF_NAMED_BY_CONTENT);
    const shownPath: string = files.has(path) || namedByContent ? path : PAGE_PATH;
    const content: FileContent | undefined = files.get(shownPath);
    if (content === undefined) {
      return context.json<ErrorAnswer>({ error: "not-found" }, 404);
    }
    if (shownPath === PAGE_PATH) {
      // A policy inside a page cannot forbid that another page shows it in a frame.
      context.header("Content-Security-Policy", `${policy}; frame-ancestors 'none'`);
    }
    if (namedByContent) {
      context.header("Cache-Control", KEPT_FOR_A_YEAR);
    }

    return context.body(content, 200, { "Content-Type": getMimeType(shownPath) ?? "application/octet-stream" });
  }
}
