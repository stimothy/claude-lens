import { AgentStart, FactOwner } from "../../sessions";
import { RowContext } from "../../transcripts";

/**
 * Finds the surroundings in which the conversations of a section started.
 *
 * That is the row with the earliest time, and of equal ones the last, which is also what the history keeps of several
 * sections. The start therefore does not depend on where a transcript was cut, though its times do not only grow.
 *
 * A copied row gives a start only where none is known, so of several copied ones the first counts, whatever its time. It
 * is kept apart from the rows of the conversation itself, because only the history can tell whether a start is known.
 */
export class AgentStarts {
  private readonly starts = new Map<string, AgentStart>();

  /** Looks at a row. One whose owner is not known says nothing about how anybody started. */
  lookAt(owner: FactOwner, { isCopy, time, folder, branch, version, entrypoint, sessionKind }: RowContext): void {
    if (!owner.isKnown) {
      return;
    }

    const key: string = JSON.stringify([owner.sessionId, owner.agentId, isCopy]);
    const known: AgentStart | undefined = this.starts.get(key);
    if (known === undefined || (!isCopy && time.getTime() <= known.time.getTime())) {
      this.starts.set(key, { owner, isFromCopy: isCopy, time, folder, branch, version, entrypoint, sessionKind });
    }
  }

  /** The start of each conversation that had a row, apart for its own rows and for copied ones. */
  found(): AgentStart[] {
    return [...this.starts.values()];
  }
}
