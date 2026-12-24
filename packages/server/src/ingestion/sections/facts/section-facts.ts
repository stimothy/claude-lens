import { TranscriptIdentity, TranscriptSection } from "../../../sessions";

/** The lists of a section that its facts go into. The starts of the agents come from the surroundings of all rows. */
export type SectionFacts = Omit<TranscriptSection, keyof TranscriptIdentity | "progress" | "starts">;

/** Lists to fill while the rows of a section are read. */
export function noFacts(): SectionFacts {
  return {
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
