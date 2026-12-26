import { FactOwner } from "../fact-owner";
import { PositionedFact } from "./file-position";

/** The surroundings that an agent started in, from the earliest of its own rows that was read or from a copied one. */
export interface AgentStart {
  /** The conversation that started. */
  owner: FactOwner;
  /** Whether that row stands as a copy in the transcript of a branch. It counts only while no other start is known. */
  isFromCopy: boolean;
  /** When that row was written. */
  time: Date;
  /** The folder that the agent was in. That of the main conversation is one of the values that tell the project. */
  folder: string;
  /** What Claude Code named as the Git branch. It can be `HEAD`, which names no branch. */
  branch: string | null;
  /** The version of Claude Code. */
  version: string | null;
  /** How Claude Code was started, such as `cli`. */
  entrypoint: string | null;
  /** The kind of session in Claude Code's own words, such as `bg`. */
  sessionKind: string | null;
}

/** The type of an agent, as a row of its transcript names it. A row that names none is not one of these. */
export interface AgentType extends PositionedFact {
  /** The conversation of the agent. */
  owner: FactOwner;
  /** The type, such as `general-purpose`. */
  agentType: string;
}

/** As which type of agent the main conversation of a session runs, which a row about the session says. */
export interface MainAgentType extends PositionedFact {
  /** The session that the row names. */
  sessionId: string;
  /** The type, such as `general-purpose`. */
  agentType: string;
}

/** What the small file beside the transcript of an agent says. It is saved apart from the transcript. */
export interface AgentFile {
  /** The session of the agent, which the path of the file tells. */
  sessionId: string;
  /** The agent, which the path of the file tells. */
  agentId: string;
  /** The type of the agent. A type that the transcript names comes before it. */
  agentType: string | null;
  /**
   * What the agent is for, in the few words of whoever started it. `undefined` when the file has none, which leaves one
   * that was saved before, and `null` when the reader holds it back, which takes that one away.
   */
  description: string | null | undefined;
  /** The tool call that started the agent. Whoever owns that tool call is the parent. */
  toolUseId: string | null;
  /** How many agents deep it was started: 1 for an agent of the main conversation. */
  depth: number | null;
}
