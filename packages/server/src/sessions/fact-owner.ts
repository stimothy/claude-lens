/** Stands in the history where the ID of an agent would, for the rows of a session that no agent can be named for. */
export const UNKNOWN_AGENT_ID = "<unknown>";

/** Whose transcript a file is, which its path tells. */
export interface TranscriptIdentity {
  /** The session that the transcript belongs to, by the ID that Claude Code gave it. */
  sessionId: string;
  /** The agent whose transcript it is, by the ID that Claude Code gave it, or `null` for the main conversation. */
  agentId: string | null;
}

/** What a row of the conversation says about where it belongs. All of it is needed to tell whose row it is. */
export interface RowOrigin {
  /** The session that the row belongs to. For a copied row that is the one it was copied from, not that of its file. */
  sessionId: string;
  /** The agent that the row names, or `null` when it names none. */
  agentId: string | null;
  /** Whether the row says that it belongs to an agent, or `null` when it does not say. */
  isSidechain: boolean | null;
  /** Whether what the row says about its agent could not be read, or contradicts itself. */
  isAgentInDoubt: boolean;
}

/** Which agent a request names, whose row says nothing else about where it belongs. */
export interface RequestOrigin {
  /** The session that sent the request. */
  sessionId: string;
  /** The agent that sent the request, or `null` when the row names none. */
  agentId: string | null;
}

/**
 * The conversation that a fact belongs to: the main one of a session, that of an agent, or an unknown one.
 *
 * Only the functions of this class make one, and they ask for everything that can put the owner in doubt. A fact of an
 * agent can therefore not become one of the main conversation because its caller left the doubt out.
 */
export class FactOwner {
  /** The session, by the ID that Claude Code gave it. */
  readonly sessionId: string;
  // Being private, it also keeps any other object from passing for an owner.
  private readonly agent: string | null;

  private constructor(sessionId: string, agent: string | null) {
    this.sessionId = sessionId;
    this.agent = agent;
  }

  /**
   * Finds whose a row of the conversation is.
   *
   * The row decides before its file. The agent of the file counts only for a row of the file's own session, because a
   * copied row comes from another one.
   */
  static ofConversationRow(row: RowOrigin, transcript: TranscriptIdentity): FactOwner {
    if (row.agentId !== null) {
      return new FactOwner(row.sessionId, row.agentId);
    }
    if (row.isSidechain === false && !row.isAgentInDoubt) {
      return new FactOwner(row.sessionId, null);
    }

    return FactOwner.ofTranscriptOrUnknown(row.sessionId, transcript);
  }

  /**
   * Finds who sent a request. One that names no agent was sent by the main conversation, unless it stands in the
   * transcript of an agent.
   */
  static ofRequest(request: RequestOrigin, transcript: TranscriptIdentity): FactOwner {
    if (request.agentId !== null || transcript.agentId === null) {
      return new FactOwner(request.sessionId, request.agentId);
    }

    return FactOwner.ofTranscriptOrUnknown(request.sessionId, transcript);
  }

  /** The agent, `null` for the main conversation, or {@link UNKNOWN_AGENT_ID}. */
  get agentId(): string | null {
    return this.agent;
  }

  /** Whether it is certain whose the fact is. */
  get isKnown(): boolean {
    return this.agent !== UNKNOWN_AGENT_ID;
  }

  /** Tells whether two facts have the same owner. */
  equals(other: FactOwner): boolean {
    return this.sessionId === other.sessionId && this.agent === other.agent;
  }

  private static ofTranscriptOrUnknown(sessionId: string, transcript: TranscriptIdentity): FactOwner {
    const isAgentOfTheFile: boolean = transcript.agentId !== null && transcript.sessionId === sessionId;

    return new FactOwner(sessionId, isAgentOfTheFile ? transcript.agentId : UNKNOWN_AGENT_ID);
  }
}
