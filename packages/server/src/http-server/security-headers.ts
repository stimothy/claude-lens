/** What a page may load that is no page of the web app: nothing. */
const CLOSED_POLICY = "default-src 'none'; frame-ancestors 'none'";
const NEVER_KEPT = "no-store";

/**
 * Adds to an answer what keeps other sites away from it and what it shows out of the browser's memory on the disk. A
 * policy and a rule for keeping that the answer already has stay as they are.
 */
export function secure(headers: Headers): void {
  headers.set("Content-Security-Policy", headers.get("Content-Security-Policy") ?? CLOSED_POLICY);
  headers.set("Cache-Control", headers.get("Cache-Control") ?? NEVER_KEPT);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
}
