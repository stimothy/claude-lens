import { expect, test } from "vitest";

import { RequestSource, Verdict, verdictOn } from "./request-source";

const PORT = 4000;
const OWN_ORIGIN = "http://127.0.0.1:4000";
const OTHER_ORIGIN = "http://127.0.0.1:5000";
const LINK: Partial<RequestSource> = {
  fetchSite: "cross-site",
  fetchMode: "navigate",
  fetchDestination: "document",
};
const LOCALHOST: Partial<RequestSource> = { host: "localhost:4000", targetHost: "localhost:4000" };

test.each<[string, Partial<RequestSource>]>([
  ["a program that is no browser", {}],
  ["a program that is no browser and stops the server", { method: "POST", path: "/api/stop" }],
  ["a person who types the address", { ...LINK, fetchSite: "none" }],
  ["a person who types an address of the API", { ...LINK, fetchSite: "none", path: "/api/health" }],
  ["the page itself, which loads a script", { fetchSite: "same-origin", fetchMode: "no-cors", path: "/assets/a.js" }],
  ["the page itself, which loads a module", { origin: OWN_ORIGIN, fetchSite: "same-origin", fetchMode: "cors" }],
  ["the page itself, which stops the server", { method: "POST", origin: OWN_ORIGIN, fetchSite: "same-origin" }],
  ["a browser that says nothing of the site", { method: "POST", origin: OWN_ORIGIN }],
  ["a link on a page of another site", LINK],
  ["a link on a page of another port", { ...LINK, fetchSite: "same-site" }],
  ["a link to a page whose path only begins like that of the API", { ...LINK, path: "/apiary" }],
])("a request of %s is the server's own", (_name: string, source: Partial<RequestSource>): void => {
  const verdict: Verdict = verdictOn(requestWith(source), PORT);

  expect(verdict).toBe("own");
});

test("the name of the server is compared without regard to case", (): void => {
  const typedInCapitals: RequestSource = requestWith({ ...LOCALHOST, host: "LocalHost:4000" });

  const verdict: Verdict = verdictOn(typedInCapitals, PORT);

  expect(verdict).toBe("redirect");
});

test.each<[string, Partial<RequestSource>]>([
  // Another name for the server, as a name that was bound to this computer afterwards has it.
  ["no name of a server", { host: undefined }],
  ["another name", { host: "evil.example:4000", targetHost: "evil.example:4000" }],
  ["another name without a port", { host: "evil.example", targetHost: "evil.example" }],
  ["a name that begins like the own one", { host: "127.0.0.1:40001", targetHost: "127.0.0.1:40001" }],
  ["no port", { host: "127.0.0.1", targetHost: "127.0.0.1" }],
  ["another port", { host: "127.0.0.1:5000", targetHost: "127.0.0.1:5000" }],
  ["the address of IPv6", { host: "[::1]:4000", targetHost: "[::1]:4000" }],
  ["a target on another server", { targetHost: "evil.example" }],
  ["a target under another name of this server", { targetHost: "localhost:4000" }],
  // Another origin.
  ["the origin of another site", { origin: "http://evil.example" }],
  ["the origin of another port", { origin: OTHER_ORIGIN }],
  ["an origin that begins like the own one", { origin: "http://127.0.0.1:40001" }],
  ["the origin with another scheme", { origin: "https://127.0.0.1:4000" }],
  ["the origin of localhost", { origin: "http://localhost:4000" }],
  ["a hidden origin", { origin: "null" }],
  ["an empty origin", { origin: "" }],
  ["the origin of another site and a link", { ...LINK, origin: "http://evil.example" }],
  // A request of another site that names no origin.
  ["an image on a page of another site", { fetchSite: "cross-site", fetchMode: "no-cors", fetchDestination: "image" }],
  ["a request of a page of another port", { fetchSite: "same-site", fetchMode: "no-cors", fetchDestination: "empty" }],
  ["a site that the browser names in a new way", { fetchSite: "same-planet" }],
  ["a frame on a page of another site", { ...LINK, fetchDestination: "iframe" }],
  ["a link whose destination is not told", { ...LINK, fetchDestination: undefined }],
  ["a page that is fetched and not opened", { ...LINK, fetchMode: "cors" }],
  ["a link whose mode is not told", { ...LINK, fetchMode: undefined }],
  ["a form on a page of another site", { ...LINK, method: "POST" }],
  ["a link to the API", { ...LINK, path: "/api/health" }],
  ["a link to the root of the API", { ...LINK, path: "/api" }],
])("a request with %s is foreign", (_name: string, source: Partial<RequestSource>): void => {
  const verdict: Verdict = verdictOn(requestWith(source), PORT);

  expect(verdict).toBe("foreign");
});

test.each<[string, Partial<RequestSource>]>([
  ["is typed", { ...LINK, fetchSite: "none" }],
  ["is followed from another site", LINK],
  ["comes from a browser that tells nothing", {}],
])(
  "an address of a page under localhost that %s leads to the own name",
  (_name: string, source: Partial<RequestSource>): void => {
    const verdict: Verdict = verdictOn(requestWith({ ...LOCALHOST, ...source }), PORT);

    expect(verdict).toBe("redirect");
  },
);

test.each<[string, Partial<RequestSource>]>([
  ["for the API", { path: "/api/health" }],
  ["that changes something", { method: "POST" }],
  ["for the head of a page", { method: "HEAD" }],
  ["that opens no page", { fetchMode: "no-cors" }],
  ["for a frame", { ...LINK, fetchDestination: "iframe" }],
  ["that names its origin", { origin: "http://localhost:4000" }],
])(
  "any other request under localhost, such as one %s, has the wrong name",
  (_name: string, source: Partial<RequestSource>): void => {
    const verdict: Verdict = verdictOn(requestWith({ ...LOCALHOST, ...source }), PORT);

    expect(verdict).toBe("wrong-name");
  },
);

function requestWith(source: Partial<RequestSource>): RequestSource {
  return {
    method: "GET",
    path: "/",
    host: "127.0.0.1:4000",
    targetHost: "127.0.0.1:4000",
    origin: undefined,
    fetchSite: undefined,
    fetchMode: undefined,
    fetchDestination: undefined,
    ...source,
  };
}
