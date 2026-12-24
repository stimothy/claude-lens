import { FactOwner, ModelCost, RunningTurn, TranscriptIdentity } from "../../../sessions";
import { ModelCostTotal, StandaloneRowFact } from "../../../transcripts";
import { SectionFacts } from "./section-facts";

/** Where a row stands that is not part of the conversation. */
export interface SessionPlace {
  /** Whose transcript the file is. */
  transcript: TranscriptIdentity;
  /** The turn that is running there. */
  turn: RunningTurn | null;
  /** The byte at which the row begins in its file. */
  position: number;
}

/** Adds what a row that is not part of the conversation says to the lists of a section. */
export function addSessionFact(
  section: SectionFacts,
  fact: StandaloneRowFact,
  { transcript, turn, position }: SessionPlace,
): void {
  const { sessionId }: StandaloneRowFact = fact;
  switch (fact.kind) {
    case "request":
      section.requests.push({
        owner: FactOwner.ofRequest(fact, transcript),
        turn,
        time: fact.time,
        requestId: fact.requestId,
        model: fact.model,
        source: fact.source,
      });
      break;
    case "worktree":
      if (fact.worktree !== null) {
        section.worktrees.push({ sessionId, ...fact.worktree });
      }
      break;
    case "mainAgent":
      section.mainAgentTypes.push({ sessionId, agentType: fact.agentType, position });
      break;
    case "title":
      section.titles.push({ sessionId, source: fact.source, title: fact.title, position });
      break;
    case "derivedFrom":
      for (const { id: originSessionId, type, via } of fact.sessions) {
        section.origins.push({ sessionId, originSessionId, type, via, position });
      }
      break;
    case "costTotal":
      section.costTotals.push({
        sessionId,
        countedSince: fact.countedSince,
        costInDollars: fact.costInDollars,
        isCostIncomplete: fact.isCostIncomplete,
        models: fact.models.flatMap(namedModel),
      });
      break;
  }
}

function namedModel({ model, ...cost }: ModelCostTotal): ModelCost[] {
  return model === null ? [] : [{ model, ...cost }];
}
