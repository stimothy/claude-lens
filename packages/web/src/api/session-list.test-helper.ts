import { SessionList, SessionSummary, SessionUsage } from "@claude-lens/contract";

const USAGE: SessionUsage = {
  bite: 2_500_000,
  costInDollars: 12.48,
  tokens: { uncachedInput: 1000, output: 2000, fiveMinuteCacheWrite: 3000, oneHourCacheWrite: 0, cacheRead: 40_000 },
  webSearches: 0,
  callsWithoutPrice: 0,
  callsInDoubt: 0,
};

/** A made-up session that has ended and whose calls all have a sure price. A test names only what it is about. */
export function aSession(differences: Partial<SessionSummary> = {}): SessionSummary {
  return {
    id: "3f9c2a71-0000-4000-8000-000000000001",
    title: "Fix the flaky login test",
    project: "/home/ada/work/shop",
    startedAt: "2026-12-24T10:05:00.000Z",
    lastActiveAt: "2026-12-24T12:05:00.000Z",
    running: "notRunning",
    models: [{ id: "claude-opus-5-6", name: "Opus 5.6" }],
    calls: 12,
    usage: USAGE,
    isIncomplete: false,
    ...differences,
  };
}

/** What a made-up session has used, all of it at a sure price. */
export function anotherUsage(differences: Partial<SessionUsage>): SessionUsage {
  return { ...USAGE, ...differences };
}

/** A made-up part of the list. Without a `next` it is the last one. */
export function aList(sessions: SessionSummary[], next: string | null = null): SessionList {
  return { sessions, next };
}
