import { expect, test } from "vitest";

import { aDetailedSession, anOriginal } from "../session-details.test-helper";
import { pathsIn, withValueAt } from "./broken-answers.test-helper";
import { SESSION_DETAILS } from "./session-details-schema";
import { SessionDetails } from "@claude-lens/contract";

const DETAILS: SessionDetails = aDetailedSession({
  missingPrices: [{ unknown: "model", calls: 1 }],
  branchedFrom: anOriginal(),
});
const FLAGS: string[] = ["isIncomplete", "branchedFrom.isInHistory"];

test("a session passes as it is, with everything that can be unknown", (): void => {
  const details: SessionDetails = aDetailedSession({
    title: null,
    project: null,
    startedAt: null,
    lastActiveAt: null,
    running: "unknown",
    models: [],
    context: null,
    missingPrices: [
      { unknown: "model", calls: 4 },
      { unknown: "speed", calls: 3 },
      { unknown: "serviceTier", calls: 2 },
      { unknown: "processingPlace", calls: 1 },
    ],
    branchedFrom: anOriginal({ title: null, isInHistory: false }),
  });

  const checked: SessionDetails = SESSION_DETAILS.parse(details);

  expect(checked).toEqual(details);
});

test.each(pathsIn(DETAILS))("a session without the right value at %s is refused", (path: string): void => {
  const missing: unknown = withValueAt(DETAILS, path, undefined);
  const wrong: unknown = withValueAt(DETAILS, path, FLAGS.includes(path) ? 1 : true);

  expect(SESSION_DETAILS.safeParse(missing).success).toBe(false);
  expect(SESSION_DETAILS.safeParse(wrong).success).toBe(false);
});

test.each([
  ["context.answeredAt", "yesterday"],
  ["missingPrices.0.unknown", "weather"],
])("a session whose %s is %j is refused", (path: string, value: string): void => {
  const details: unknown = withValueAt(DETAILS, path, value);

  expect(SESSION_DETAILS.safeParse(details).success).toBe(false);
});
