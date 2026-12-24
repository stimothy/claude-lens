import { TranscriptIdentity, TranscriptSection } from "../../../sessions";

/** The lists of a section, without whose transcript it is and how far the reading came. */
export type SectionFacts = Omit<TranscriptSection, keyof TranscriptIdentity | "progress">;

/** Lists to fill while the rows of a section are read. */
export function noFacts(): SectionFacts {
  return {
    starts: [],
    agentTypes: [],
    mainAgentTypes: [],
    turns: [],
    messages: [],
    turnEnds: [],
    compactions: [],
    recaps: [],
    calls: [],
    toolCalls: [],
    toolResults: [],
    requests: [],
    apiErrors: [],
    worktrees: [],
    titles: [],
    origins: [],
    costTotals: [],
  };
}
