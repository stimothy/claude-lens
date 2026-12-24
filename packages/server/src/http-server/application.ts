import { Context, Hono, Next } from "hono";
import { bodyLimit } from "hono/body-limit";

import { ErrorDisclosure, textOfError } from "../disclosure";
import { saysItIsJson } from "./requests/json-request";
import { Verdict, verdictOn } from "./requests/request-source";
import { secure } from "./security-headers";
import { ErrorAnswer } from "@claude-lens/contract";

const LARGEST_BODY_IN_BYTES = 65_536;
const REFUSED = "This address answers only its own pages.";
// Neither changes anything, which every route has to keep to. A link on any site can lead to a page.
const READING_METHODS: string[] = ["GET", "HEAD"];

/** The routes that a controller answers, and the path that they stand below. */
export interface Mount {
  /** A path below `/api`, such as `/api/sessions`. */
  path: string;
  /** The routes of the controller, with their paths from there on. */
  routes: Hono;
}

/** What the application is put together from. */
export interface ApplicationParts {
  /** The port that the server listens on, which is part of its own name. */
  port: number;
  /** The routes of the API. */
  mounts: Mount[];
  /** The routes that answer every path that does not belong to the API. */
  pages: Hono;
  /** Makes of an error what may be logged of it. */
  discloseError: ErrorDisclosure;
}

/**
 * Puts together what answers the requests. The checks stand before every route, so a new route is behind them without
 * doing anything: where a request comes from, that one that changes something says it is JSON, and the size of its body.
 */
export function createApplication({ port, mounts, pages, discloseError }: ApplicationParts): Hono {
  const application = new Hono();
  application.use(async (context: Context, next: Next): Promise<void> => {
    await next();
    secure(context.res.headers);
  });
  application.use((context: Context, next: Next): Promise<Response | undefined> => refuseForeign(context, next, port));
  application.use(refuseChangesWithoutJson);
  application.use(
    bodyLimit({
      maxSize: LARGEST_BODY_IN_BYTES,
      onError: (context: Context): Response => context.json<ErrorAnswer>({ error: "too-large" }, 413),
    }),
  );
  for (const { path, routes } of mounts) {
    application.route(path, routes);
  }
  application.all("/api/*", notFound);
  application.route("/", pages);
  application.notFound(notFound);
  application.onError((error: Error, context: Context): Response => {
    // The page hears only that something failed. The log hears what quotes nothing of a session.
    console.error(textOfError(discloseError(error)));

    return context.json<ErrorAnswer>({ error: "internal-error" }, 500);
  });

  return application;
}

async function refuseForeign(context: Context, next: Next, port: number): Promise<Response | undefined> {
  const address = new URL(context.req.url);
  const verdict: Verdict = verdictOn(
    {
      method: context.req.method,
      path: context.req.path,
      host: context.req.header("Host"),
      targetHost: address.host,
      origin: context.req.header("Origin"),
      fetchSite: context.req.header("Sec-Fetch-Site"),
      fetchMode: context.req.header("Sec-Fetch-Mode"),
      fetchDestination: context.req.header("Sec-Fetch-Dest"),
    },
    port,
  );
  switch (verdict) {
    case "own":
      await next();

      return undefined;
    case "redirect":
      // For now only, because a browser remembers a lasting redirect, also for another program that uses the port later.
      // The address is put together from parts, so that a path such as //evil.example stays a path.
      return context.redirect(`http://127.0.0.1:${port}${address.pathname}${address.search}`, 302);
    case "wrong-name":
      return context.text(`Use http://127.0.0.1:${port} instead of localhost.`, 403);
    case "foreign":
      return context.text(REFUSED, 403);
  }
}

async function refuseChangesWithoutJson(context: Context, next: Next): Promise<Response | undefined> {
  if (!READING_METHODS.includes(context.req.method) && !saysItIsJson(context.req.header("Content-Type"))) {
    return context.json<ErrorAnswer>({ error: "json-only" }, 415);
  }
  await next();

  return undefined;
}

function notFound(context: Context): Response {
  return context.json<ErrorAnswer>({ error: "not-found" }, 404);
}
