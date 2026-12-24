import { Context, Hono } from "hono";
import { afterEach, expect, MockInstance, test, vi } from "vitest";

import { disclosureOf } from "../disclosure";
import { createApplication } from "./application";
import { WebApp } from "./web-app/web-app";
import { WebAppController } from "./web-app/web-app-controller";

const PORT = 4000;
const OWN = "http://127.0.0.1:4000";
const PAGE_POLICY = "default-src 'none'; script-src 'self'; frame-ancestors 'none'";
const CLOSED_POLICY = "default-src 'none'; frame-ancestors 'none'";
const JSON_TYPE: Record<string, string> = { "Content-Type": "application/json" };
const LARGEST_BODY = 65_536;

class QuietError extends Error {}

/** An error that throws another one of its kind when somebody asks what it says. */
class UnreadableError extends Error {
  override get message(): string {
    throw new UnreadableError();
  }
}

afterEach((): void => {
  vi.restoreAllMocks();
});

test.each(["/", "/sessions/1", "/sessions/a.b", "/robots.txt", "/apiary", "/assets", "//evil.example/", "/index.html"])(
  "the path %s shows the page, with its policy as a header, and is not kept by the browser",
  async (path: string): Promise<void> => {
    const answer: Response = await ask(path);

    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe("<html></html>");
    expect(headersOf(answer)).toEqual({
      "cache-control": "no-store",
      "content-security-policy": PAGE_POLICY,
      "content-type": "text/html; charset=utf-8",
      "cross-origin-opener-policy": "same-origin",
      "cross-origin-resource-policy": "same-origin",
      "referrer-policy": "same-origin",
      "x-content-type-options": "nosniff",
    });
  },
);

test("a file of the build is kept by the browser, because its name changes with its content", async (): Promise<void> => {
  const answer: Response = await ask("/assets/app-1.js");

  expect(await answer.text()).toBe("app();");
  expect(headersOf(answer)).toMatchObject({
    "cache-control": "public, max-age=31536000, immutable",
    "content-security-policy": CLOSED_POLICY,
    "content-type": "text/javascript; charset=utf-8",
  });
});

test("a file beside the page is served as itself and is not kept", async (): Promise<void> => {
  const answer: Response = await ask("/notes.unknown");

  expect(await answer.text()).toBe("notes");
  expect(headersOf(answer)).toMatchObject({
    "cache-control": "no-store",
    "content-type": "application/octet-stream",
  });
});

test("the head of a page has no body", async (): Promise<void> => {
  const answer: Response = await ask("/", { method: "HEAD" });

  expect(answer.status).toBe(200);
  expect(await answer.text()).toBe("");
});

test.each<[string, RequestInit, number, string]>([
  ["/assets/gone.js", {}, 404, "not-found"],
  ["/api", {}, 404, "not-found"],
  ["/api/unknown", {}, 404, "not-found"],
  ["/api/failing", {}, 500, "internal-error"],
  ["/api/failing/unreadably", {}, 500, "internal-error"],
  ["/", { method: "POST", headers: JSON_TYPE }, 404, "not-found"],
  ["/api/count", { method: "POST" }, 415, "json-only"],
  ["/api/count", { method: "POST", headers: { "Content-Type": "text/plain" } }, 415, "json-only"],
  ["/api/count", { method: "DELETE" }, 415, "json-only"],
  ["/api/count", { method: "OPTIONS" }, 415, "json-only"],
  ["/api/count", { method: "POST", headers: JSON_TYPE, body: "a".repeat(LARGEST_BODY + 1) }, 413, "too-large"],
])(
  "%s with %o answers %i and says only %s",
  async (path: string, request: RequestInit, status: number, error: string): Promise<void> => {
    vi.spyOn(console, "error").mockReturnValue(undefined);

    const answer: Response = await ask(path, request);

    expect(answer.status).toBe(status);
    expect(await answer.json()).toEqual({ error });
    expect(headersOf(answer)).toMatchObject({
      "cache-control": "no-store",
      "content-security-policy": CLOSED_POLICY,
      "x-content-type-options": "nosniff",
    });
  },
);

test.each<[string, string, string]>([
  ["an error that a route did not expect", "/api/failing", "Error: <withheld>\n"],
  ["a text that a route throws", "/api/failing/with-text", "Error: <withheld>\n"],
  ["an error that is known to quote nothing", "/api/failing/quietly", "QuietError: The oven is cold.\n"],
  ["an error that cannot be read", "/api/failing/unreadably", "<withheld>: <withheld>\n"],
])(
  "%s is written to the log without anything that could quote a session",
  async (_case: string, path: string, beginning: string): Promise<void> => {
    const log: MockInstance<typeof console.error> = vi.spyOn(console, "error").mockReturnValue(undefined);

    await ask(path);

    expect(log).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^ {4}at /m));
    const written: string = String(log.mock.calls[0]?.[0]);
    expect(written.startsWith(beginning)).toBe(true);
    expect(written).not.toContain("SECRET");
  },
);

test("a request with a body of the largest size reaches its route", async (): Promise<void> => {
  const answer: Response = await ask("/api/count", {
    method: "POST",
    headers: JSON_TYPE,
    body: "a".repeat(LARGEST_BODY),
  });

  expect(await answer.json()).toEqual({ characters: LARGEST_BODY });
});

test.each<[string, string, Record<string, string>]>([
  ["GET", "/", { Host: "evil.example" }],
  ["GET", "/assets/app-1.js", { Origin: "http://evil.example" }],
  ["POST", "/api/count", { ...JSON_TYPE, Origin: "http://evil.example" }],
  ["OPTIONS", "/api/count", { Origin: "http://evil.example", "Access-Control-Request-Method": "POST" }],
  ["GET", "/api/count", { "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "no-cors" }],
  ["GET", "/", { "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "iframe" }],
  ["GET", "/", { "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "no-cors", "Sec-Fetch-Dest": "document" }],
  // The routes read the escape, so the check has to read it too.
  [
    "GET",
    "/%61pi/count",
    { "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document" },
  ],
])(
  "%s %s with %o is refused before a route sees it",
  async (method: string, path: string, headers: Record<string, string>): Promise<void> => {
    const answer: Response = await ask(path, { method, headers });

    expect(answer.status).toBe(403);
    expect(await answer.text()).toBe("This address answers only its own pages.");
    expect(headersOf(answer)).toMatchObject({ "cache-control": "no-store", "content-security-policy": CLOSED_POLICY });
    expect(answer.headers.has("access-control-allow-origin")).toBe(false);
  },
);

test("an address whose name differs from that in the header is refused", async (): Promise<void> => {
  const answer: Response = await application().request("http://evil.example/", { headers: { Host: "127.0.0.1:4000" } });

  expect(answer.status).toBe(403);
});

test.each<[string, string]>([
  ["/", `${OWN}/`],
  ["/sessions/a%20b%2Fc?x=1&y=%26", `${OWN}/sessions/a%20b%2Fc?x=1&y=%26`],
  ["//evil.example/a", `${OWN}//evil.example/a`],
])("the page %s under localhost is found at %s", async (path: string, address: string): Promise<void> => {
  const answer: Response = await askLocalhost(path);

  expect(answer.status).toBe(302);
  expect(answer.headers.get("location")).toBe(address);
  expect(headersOf(answer)).toMatchObject({ "cache-control": "no-store", "content-security-policy": CLOSED_POLICY });
});

test("any other request under localhost hears which name to use", async (): Promise<void> => {
  const answer: Response = await askLocalhost("/api/count");

  expect(answer.status).toBe(403);
  expect(await answer.text()).toBe("Use http://127.0.0.1:4000 instead of localhost.");
});

test.each(["/", "/sessions/1", "/assets/app-1.js"])(
  "without a build of the web app, %s says so",
  async (path: string): Promise<void> => {
    const answer: Response = await application(null).request(`${OWN}${path}`, { headers: { Host: "127.0.0.1:4000" } });

    expect(answer.status).toBe(503);
    expect(await answer.text()).toBe("The web app is not built. Run npm run build, and start claude-lens again.");
    expect(headersOf(answer)).toMatchObject({ "cache-control": "no-store", "content-security-policy": CLOSED_POLICY });
  },
);

async function ask(path: string, request: RequestInit = {}): Promise<Response> {
  const headers = new Headers(request.headers);
  if (!headers.has("Host")) {
    headers.set("Host", "127.0.0.1:4000");
  }

  return application().request(`http://${headers.get("Host") ?? ""}${path}`, { ...request, headers });
}

async function askLocalhost(path: string): Promise<Response> {
  return application().request(`http://localhost:4000${path}`, { headers: { Host: "localhost:4000" } });
}

function application(webApp: WebApp | null = madeUpWebApp()): Hono {
  const routes = new Hono();
  routes.post("/count", async (context: Context): Promise<Response> => {
    const body: string = await context.req.text();

    return context.json({ characters: body.length });
  });
  routes.get("/failing", (): Response => {
    throw new Error("SECRET");
  });
  routes.get("/failing/with-text", (): Response => {
    AbortSignal.abort("SECRET").throwIfAborted();

    return new Response();
  });
  routes.get("/failing/unreadably", (): Response => {
    throw new UnreadableError();
  });
  routes.get("/failing/quietly", (): Response => {
    throw new QuietError("The oven is cold.");
  });

  return createApplication({
    port: PORT,
    mounts: [{ path: "/api", routes }],
    pages: new WebAppController(webApp).routes(),
    discloseError: disclosureOf([QuietError]),
  });
}

function madeUpWebApp(): WebApp {
  const encoder = new TextEncoder();

  return {
    files: new Map([
      ["/index.html", encoder.encode("<html></html>")],
      ["/assets/app-1.js", encoder.encode("app();")],
      ["/notes.unknown", encoder.encode("notes")],
    ]),
    policy: "default-src 'none'; script-src 'self'",
  };
}

function headersOf(answer: Response): Record<string, string> {
  return Object.fromEntries(answer.headers);
}
