const API_PATH = /^\/api(?:\/|$)/;

/**
 * What the server makes of where a request comes from:
 *
 * - `own`: it comes from a page of this server, from a person who opens one, or from a program that is no browser.
 * - `redirect`: a person opens a page under the name localhost, and is sent on to the server's own name.
 * - `wrong-name`: any other request under the name localhost.
 * - `foreign`: it comes from a page of another site, or under a name that is not that of this server.
 */
export type Verdict = "foreign" | "own" | "redirect" | "wrong-name";

/** What a request tells about where it comes from. What it does not tell is `undefined`. */
export interface RequestSource {
  /** The method of HTTP, in capitals. */
  method: string;
  /** The path as the routes see it, so with its escapes read. */
  path: string;
  /** The header `Host`: the name and the port under which the sender knows the server. */
  host: string | undefined;
  /** The name and the port in the address that is asked for. It differs from the header only when a request names both. */
  targetHost: string;
  /** The header `Origin`: the site whose page sent the request. A browser leaves it out of most `GET` requests. */
  origin: string | undefined;
  /** The header `Sec-Fetch-Site`: how the site whose page sent the request relates to this server. */
  fetchSite: string | undefined;
  /** The header `Sec-Fetch-Mode`: how the browser asks, such as `navigate` when it opens a page. */
  fetchMode: string | undefined;
  /** The header `Sec-Fetch-Dest`: what the answer is for, such as `document` for a page that is not in a frame. */
  fetchDestination: string | undefined;
}

/** Decides whether the server that listens on a port may answer a request. It refuses what it does not know. */
export function verdictOn(source: RequestSource, port: number): Verdict {
  const ownName = `127.0.0.1:${port}`;
  const name: string | undefined = source.host?.toLowerCase();
  if (name !== source.targetHost) {
    return "foreign";
  }
  if (name === `localhost:${port}`) {
    return mayOpenAPage(source) ? "redirect" : "wrong-name";
  }
  if (name !== ownName || (source.origin !== undefined && source.origin !== `http://${ownName}`)) {
    return "foreign";
  }

  return comesFromHere(source) || isLinkToAPage(source) ? "own" : "foreign";
}

/** A browser tells how far away the page is that asks. A program that is no browser does not send the header. */
function comesFromHere(source: RequestSource): boolean {
  return [undefined, "same-origin", "none"].includes(source.fetchSite);
}

/** A link on another site may lead to a page, as to any other site, because that site sees nothing of the page. */
function isLinkToAPage(source: RequestSource): boolean {
  return (
    source.method === "GET" &&
    source.fetchMode === "navigate" &&
    source.fetchDestination === "document" &&
    !API_PATH.test(source.path)
  );
}

function mayOpenAPage(source: RequestSource): boolean {
  return (
    source.origin === undefined &&
    isLinkToAPage({
      ...source,
      fetchMode: source.fetchMode ?? "navigate",
      fetchDestination: source.fetchDestination ?? "document",
    })
  );
}
