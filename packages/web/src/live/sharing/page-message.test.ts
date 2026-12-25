import { expect, test } from "vitest";

import { z } from "../../api";
import { PAGE_MESSAGE, PageMessage, SHARED_NAME } from "./page-message";

// When this test fails because a message has changed, raise the number in the name with it. Pages of an older build that
// are still open would otherwise listen to messages that they do not know.
test("the number in the shared name belongs to these messages", (): void => {
  const messages: unknown = z.toJSONSchema(PAGE_MESSAGE);

  expect(SHARED_NAME).toBe("claude-lens.events.1");
  expect(messages).toEqual({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    oneOf: [
      anObject({
        kind: { type: "string", const: "connection" },
        connection: oneOf("connecting", "lost", "open", "stopped"),
      }),
      anObject({
        kind: { type: "string", const: "news" },
        news: {
          oneOf: [
            anObject({ kind: oneOf("everything", "reading", "running") }),
            anObject({
              kind: { type: "string", const: "sessions" },
              sessionIds: { anyOf: [{ type: "array", items: { type: "string" } }, { type: "null" }] },
            }),
          ],
        },
      }),
      anObject({ kind: { type: "string", const: "opened" } }),
      anObject({ kind: { type: "string", const: "hello" } }),
      anObject({ kind: { type: "string", const: "stopped" } }),
    ],
  });
});

test.each<PageMessage>([
  { kind: "connection", connection: "lost" },
  { kind: "news", news: { kind: "sessions", sessionIds: ["a"] } },
  { kind: "news", news: { kind: "sessions", sessionIds: null } },
  { kind: "news", news: { kind: "everything" } },
  { kind: "opened" },
])("the message %j passes as it is", (message: PageMessage): void => {
  const checked: PageMessage = PAGE_MESSAGE.parse(message);

  expect(checked).toEqual(message);
});

function anObject(properties: object): object {
  return { type: "object", properties, required: Object.keys(properties), additionalProperties: false };
}

function oneOf(...names: string[]): object {
  return { type: "string", enum: names };
}
