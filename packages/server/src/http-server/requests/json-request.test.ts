import { expect, test } from "vitest";

import { saysItIsJson } from "./json-request";

test.each(["application/json", "Application/JSON", "application/json; charset=utf-8", " application/json ;x=1"])(
  "the content type '%s' is that of JSON",
  (contentType: string): void => {
    expect(saysItIsJson(contentType)).toBe(true);
  },
);

// A page of another site may send the first four without asking first.
test.each([
  undefined,
  "text/plain",
  "application/x-www-form-urlencoded",
  "text/plain; application/json",
  "application/jsonp",
  "application/json, text/plain",
  "",
])("the content type '%s' is not that of JSON", (contentType: string | undefined): void => {
  expect(saysItIsJson(contentType)).toBe(false);
});
