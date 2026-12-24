/**
 * Tells whether the header `Content-Type` of a request says that its body is JSON.
 *
 * A browser lets a page of another site send such a request only after it has asked the server, which never agrees.
 */
export function saysItIsJson(contentType: string | undefined): boolean {
  return contentType?.split(";")[0]?.trim().toLowerCase() === "application/json";
}
