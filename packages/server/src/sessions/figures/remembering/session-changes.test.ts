import { expect, test } from "vitest";

import { SessionChanges } from "./session-changes";

test("each session has a count of its own", (): void => {
  const changes = new SessionChanges();

  changes.note({ sessionId: "session-1", agentIds: new Set([null]) });
  changes.note({ sessionId: "session-1", agentIds: new Set() });
  changes.note({ sessionId: "session-2", agentIds: new Set() });

  expect(["session-1", "session-2", "session-3"].map((id: string): number => changes.countOf(id))).toEqual([2, 1, 0]);
});

test("only the conversations that have changed after a count are named", (): void => {
  const changes = new SessionChanges();
  changes.note({ sessionId: "session-1", agentIds: new Set(["agent-1", "agent-2"]) });
  const count: number = changes.countOf("session-1");
  changes.note({ sessionId: "session-1", agentIds: new Set([null, "agent-2"]) });
  changes.note({ sessionId: "session-2", agentIds: new Set(["agent-1"]) });

  const changed: Set<string | null> = changes.conversationsSince("session-1", count);

  expect(changed).toEqual(new Set([null, "agent-2"]));
});
