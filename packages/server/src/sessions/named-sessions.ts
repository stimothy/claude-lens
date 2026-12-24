import { TranscriptSection } from "./transcript-section";

/** Anything that one of the lists of a section holds. */
type Fact = Extract<TranscriptSection[keyof TranscriptSection], unknown[]>[number];

/** Finds every session that a section says something about: that of its file, and each other one that a row names. */
export function sessionsNamedIn(section: TranscriptSection): string[] {
  const facts: Fact[] = Object.values(section).flatMap((value: TranscriptSection[keyof TranscriptSection]): Fact[] =>
    Array.isArray(value) ? value : [],
  );

  return [...new Set([section.sessionId, ...facts.flatMap(sessionOf)])];
}

// A tool call names no session, but it comes from the row of a call, which does.
function sessionOf(fact: Fact): string[] {
  if ("owner" in fact) {
    return [fact.owner.sessionId];
  }

  return "sessionId" in fact ? [fact.sessionId] : [];
}
