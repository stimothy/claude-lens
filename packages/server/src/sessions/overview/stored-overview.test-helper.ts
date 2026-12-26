import { DatabaseSync } from "node:sqlite";

import { DatabaseOverviewRepository } from "./database-overview-repository";
import { SessionExtent, SessionFacts } from "./overview-repository";

/** What the history tells the pages about a session as a whole. */
export type StoredOverview = SessionFacts & SessionExtent;

/**
 * Finds what the history tells the pages about a session as a whole.
 *
 * @throws if the history does not have the session.
 */
export function storedOverviewOf(database: DatabaseSync, sessionId: string): StoredOverview {
  const repository = new DatabaseOverviewRepository(database);
  const facts: SessionFacts | null = repository.find(sessionId);
  if (facts === null) {
    throw new Error("The history does not have the session.");
  }

  return { ...facts, ...repository.extentOf(facts.sessionKey) };
}
