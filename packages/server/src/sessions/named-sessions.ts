import { FactOwner, UNKNOWN_AGENT_ID } from "./fact-owner";
import { SessionChange } from "./figures/remembering/session-changes";
import { TranscriptSection } from "./transcript-section";

/** Anything that one of the lists of a section holds. */
type Fact = Extract<TranscriptSection[keyof TranscriptSection], unknown[]>[number];

/** Finds every session that a section says something about: that of its file, and each other one that a row names. */
export function sessionsNamedIn(section: TranscriptSection): string[] {
  return [...new Set([section.sessionId, ...factsOf(section).flatMap(sessionOf)])];
}

/**
 * Finds what saving a section can change: every session that it names, each with the conversations that a row names. Where
 * it names one, the unknown agent is among them, because a call of that one can go over to the one that is named.
 */
export function changesNamedIn(section: TranscriptSection): SessionChange[] {
  const owners: FactOwner[] = factsOf(section).flatMap((fact: Fact): FactOwner[] =>
    "owner" in fact ? [fact.owner] : [],
  );

  return sessionsNamedIn(section).map((sessionId: string): SessionChange => {
    const named: (string | null)[] = owners
      .filter((owner: FactOwner): boolean => owner.sessionId === sessionId)
      .map(({ agentId }: FactOwner): string | null => agentId);

    return { sessionId, agentIds: new Set(named.length === 0 ? [] : [...named, UNKNOWN_AGENT_ID]) };
  });
}

function factsOf(section: TranscriptSection): Fact[] {
  return Object.values(section).flatMap((value: TranscriptSection[keyof TranscriptSection]): Fact[] =>
    Array.isArray(value) ? value : [],
  );
}

// A tool call names no session, but it comes from the row of a call, which does.
function sessionOf(fact: Fact): string[] {
  if ("owner" in fact) {
    return [fact.owner.sessionId];
  }

  return "sessionId" in fact ? [fact.sessionId] : [];
}
