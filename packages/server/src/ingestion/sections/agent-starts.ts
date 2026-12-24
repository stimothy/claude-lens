import { AgentStart, FactOwner } from "../../sessions";
import { RowContext } from "../../transcripts";

/**
 * Finds the surroundings in which the conversations of a section started.
 *
 * That is the row with the earliest time, and of equal ones the last, which is also what the history keeps of several
 * sections. The start therefore does not depend on where a transcript was cut, though its times do not only grow.
 */
export class AgentStarts {
  private readonly starts = new Map<string, AgentStart>();

  /** Looks at a row. One whose owner is not known says nothing about how anybody started. */
  lookAt(owner: FactOwner, { time, folder, branch, version, entrypoint, sessionKind }: RowContext): void {
    if (!owner.isKnown) {
      return;
    }

    const key: string = JSON.stringify([owner.sessionId, owner.agentId]);
    const earliest: AgentStart | undefined = this.starts.get(key);
    if (earliest === undefined || time.getTime() <= earliest.time.getTime()) {
      this.starts.set(key, { owner, time, folder, branch, version, entrypoint, sessionKind });
    }
  }

  /** The start of each conversation that had a row. */
  found(): AgentStart[] {
    return [...this.starts.values()];
  }
}
