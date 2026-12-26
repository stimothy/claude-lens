import { expect, test } from "vitest";

import { FactOwner } from "./fact-owner";
import { SessionChange } from "./figures/remembering/session-changes";
import { changesNamedIn, sessionsNamedIn } from "./named-sessions";
import { TranscriptSection } from "./transcript-section";
import {
  aCall,
  aCompaction,
  aCostTotal,
  aMessage,
  anApiError,
  anOrigin,
  aRecap,
  aRequest,
  aSection,
  aStart,
  aTitle,
  aToolResult,
  aTurn,
  aTurnEnd,
  aWorktree,
  agentOf,
  mainOf,
} from "./transcript-section.test-helper";

const OTHER: { owner: FactOwner } = { owner: mainOf("session-2") };
const OF_OTHER: { sessionId: string } = { sessionId: "session-2" };

test.each<Partial<TranscriptSection>>([
  { starts: [aStart(OTHER)] },
  { agentTypes: [{ ...OTHER, agentType: "baker", position: 3 }] },
  { mainAgentTypes: [{ ...OF_OTHER, agentType: "baker", position: 3 }] },
  { turns: [aTurn(OTHER)] },
  { messages: [aMessage(OTHER)] },
  { turnEnds: [aTurnEnd(OTHER)] },
  { compactions: [aCompaction(OTHER)] },
  { recaps: [aRecap(OTHER)] },
  { calls: [aCall(OTHER)] },
  { toolResults: [aToolResult(OTHER)] },
  { requests: [aRequest(OTHER)] },
  { apiErrors: [anApiError(OTHER)] },
  { worktrees: [aWorktree(OF_OTHER)] },
  { titles: [aTitle(OF_OTHER)] },
  { origins: [anOrigin(OF_OTHER)] },
  { costTotals: [aCostTotal(OF_OTHER)] },
])("the session that a fact names is found beside that of the file: %j", (facts: Partial<TranscriptSection>): void => {
  const sessionIds: string[] = sessionsNamedIn(aSection(facts));

  expect(sessionIds).toEqual(["session-1", "session-2"]);
});

test("a session is named once, however many facts name it", (): void => {
  const sessionIds: string[] = sessionsNamedIn(aSection({ calls: [aCall(), aCall(OTHER), aCall(OTHER)] }));

  expect(sessionIds).toEqual(["session-1", "session-2"]);
});

test("a saving can change the conversations that a row names, and the unknown one of each session that has any", (): void => {
  const section: TranscriptSection = aSection({
    calls: [aCall(), aCall({ owner: agentOf("session-1", "agent-1") })],
    messages: [aMessage({ owner: agentOf("session-2", "agent-2") })],
    titles: [aTitle({ sessionId: "session-3" })],
  });

  const changes: SessionChange[] = changesNamedIn(section);

  expect(changes).toEqual([
    { sessionId: "session-1", agentIds: new Set([null, "agent-1", "<unknown>"]) },
    { sessionId: "session-2", agentIds: new Set(["agent-2", "<unknown>"]) },
    { sessionId: "session-3", agentIds: new Set() },
  ]);
});

test("a conversation is named as the database gives its ID back, which holds no half of a surrogate pair", (): void => {
  const section: TranscriptSection = aSection({ calls: [aCall({ owner: agentOf("session-1", "\ud800x") })] });

  const changes: SessionChange[] = changesNamedIn(section);

  expect(changes).toEqual([{ sessionId: "session-1", agentIds: new Set(["\ufffdx", "<unknown>"]) }]);
});
