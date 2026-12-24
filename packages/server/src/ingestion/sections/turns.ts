import { FactOwner, RunningTurn, TranscriptIdentity } from "../../sessions";
import { PromptFact } from "../../transcripts";

const PARENT = "coordinator";

/** Knows which turn is running while a transcript is read from top to bottom, and which prompts start another one. */
export class Turns {
  private readonly transcript: TranscriptIdentity;
  private runningTurn: RunningTurn | null;

  /** Takes the turn that was running at the place from which the reading goes on, or `null` at the start of the file. */
  constructor(transcript: TranscriptIdentity, runningTurn: RunningTurn | null) {
    this.transcript = transcript;
    this.runningTurn = runningTurn;
  }

  /** The turn that is running at this place, or `null` before the first one. */
  get running(): RunningTurn | null {
    return this.runningTurn;
  }

  /**
   * Finds the turn that a prompt starts, or `null` when the prompt belongs to the one that is running.
   *
   * A main conversation numbers its turns itself. Those of the agent whose transcript it is are counted here, and nobody
   * can count those of another agent. The started turn is the running one from here on, except for the turn of somebody else
   * in the transcript of an agent: the count of the agent would be lost with its own turn.
   */
  startedBy(prompt: PromptFact, owner: FactOwner): RunningTurn | null {
    const isOfTheAgent: boolean = this.isOfTheAgent(owner);
    const turnIndex: number | null = isOfTheAgent ? this.nextIndex(prompt) : ownIndex(prompt, owner);
    if (turnIndex === null) {
      return null;
    }

    const started: RunningTurn = { owner, turnIndex };
    if (isOfTheAgent || this.transcript.agentId === null) {
      this.runningTurn = started;
    }

    return started;
  }

  private isOfTheAgent(owner: FactOwner): boolean {
    const { sessionId, agentId }: TranscriptIdentity = this.transcript;

    return agentId !== null && owner.agentId === agentId && owner.sessionId === sessionId;
  }

  private nextIndex({ isCompactionSummary, origin }: PromptFact): number | null {
    if (isCompactionSummary) {
      return null;
    }
    if (this.runningTurn === null) {
      return 1;
    }

    return origin === PARENT ? this.runningTurn.turnIndex + 1 : null;
  }
}

// The prompt of an unknown agent starts a turn too. The rows after it then have none, and not that of an earlier prompt.
// The reader gives a summary no position, because its row repeats that of an earlier turn.
function ownIndex({ turnPosition }: PromptFact, owner: FactOwner): number | null {
  const isOfAnAgent: boolean = owner.isKnown && owner.agentId !== null;

  return isOfAnAgent || turnPosition === null ? null : turnPosition.turnIndex;
}
