/** What one saving changed about a session. */
export interface SessionChange {
  /** The session, by the ID that Claude Code gave it. */
  sessionId: string;
  /**
   * The conversations of the session whose calls can be others now, by the IDs of their agents. That of the main one is
   * `null`. When a call moves, the one that it leaves is among them too. There are none when something else about the
   * session was saved, such as its title.
   */
  agentIds: ReadonlySet<string | null>;
}

interface ChangesOfSession {
  count: number;
  /** The count that each conversation got with its last change. */
  conversations: Map<string | null, number>;
}

/**
 * Counts the changes of each session. It is the one place that tells whether something that was worked out about a session
 * still holds, so everything that is remembered goes by the same count.
 */
export class SessionChanges {
  private readonly sessions = new Map<string, ChangesOfSession>();

  /** Counts a change. It has to be called together with whatever changes the session. */
  note({ sessionId, agentIds }: SessionChange): void {
    const session: ChangesOfSession = this.sessions.get(sessionId) ?? { count: 0, conversations: new Map() };
    session.count += 1;
    for (const agentId of agentIds) {
      session.conversations.set(agentId, session.count);
    }
    this.sessions.set(sessionId, session);
  }

  /** How often a session has changed so far. */
  countOf(sessionId: string): number {
    return this.sessions.get(sessionId)?.count ?? 0;
  }

  /** Finds the conversations of a session that have changed since it had this count. */
  conversationsSince(sessionId: string, count: number): Set<string | null> {
    const changed = new Set<string | null>();
    for (const [agentId, lastChange] of this.sessions.get(sessionId)?.conversations ?? []) {
      if (lastChange > count) {
        changed.add(agentId);
      }
    }

    return changed;
  }
}
