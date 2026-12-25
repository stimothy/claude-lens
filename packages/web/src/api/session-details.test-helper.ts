import { aSession } from "./session-list.test-helper";
import { SessionDetails } from "@claude-lens/contract";

/** A made-up session as its own page gets it, about which nothing is in doubt. A test names only what it is about. */
export function aDetailedSession(differences: Partial<SessionDetails> = {}): SessionDetails {
  return {
    ...aSession(),
    agents: 3,
    context: {
      answeredAt: "2026-12-24T12:04:00.000Z",
      model: { id: "claude-opus-5-6", name: "Opus 5.6" },
      promptTokens: 112_485,
      tokens: { uncachedInput: 12, output: 1204, fiveMinuteCacheWrite: 0, oneHourCacheWrite: 2301, cacheRead: 110_172 },
    },
    missingPrices: [],
    rowsNotUnderstood: 0,
    ...differences,
  };
}
