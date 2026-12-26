import { FactOwner, NumberedPrompt, RunningTurn, TranscriptIdentity } from "../../sessions";
import { PromptFact } from "../../transcripts";

const PARENT = "coordinator";

/** A prompt with what its row says of its place. */
export interface PlacedPrompt {
  /** What the prompt says. */
  prompt: PromptFact;
  /** Whose the prompt is. */
  owner: FactOwner;
  /** The row of the prompt, by its ID. */
  rowUuid: string;
  /** The row that the prompt follows, by its ID, or `null` when it names none. */
  followsRowUuid: string | null;
}

/** A turn that a prompt has started. */
export interface StartedTurn extends RunningTurn {
  /**
   * The number that Claude Code gave the turn, which a rewind can make smaller than the counted one. It is `null` for a
   * turn of an agent and for one of another session, whose turns are not counted here.
   */
  ownIndex: number | null;
}

/** Knows which turn is running while a transcript is read from top to bottom, and which prompts start another one. */
export class Turns {
  private readonly transcript: TranscriptIdentity;
  private runningTurn: RunningTurn | null;
  private runningPrompt: NumberedPrompt | null;

  /**
   * Takes the turn that was running at the place from which the reading goes on and the prompt that started it, or `null`
   * for both at the start of the file.
   */
  constructor(transcript: TranscriptIdentity, runningTurn: RunningTurn | null, runningPrompt: NumberedPrompt | null) {
    this.transcript = transcript;
    this.runningTurn = runningTurn;
    // The rule for a rewind compares prompts of the conversation of the file only.
    this.runningPrompt = runningTurn !== null && this.isOfTheTranscript(runningTurn.owner) ? runningPrompt : null;
  }

  /** The turn that is running at this place, or `null` before the first one. */
  get running(): RunningTurn | null {
    return this.runningTurn;
  }

  /**
   * Finds the turn that a prompt starts, or `null` when the prompt belongs to the one that is running. The started turn is
   * the running one from here on. When the row that started the running turn comes again, it starts the same turn again.
   *
   * A main conversation numbers its turns itself, and after a rewind they are counted on from there. The turns of the agent
   * whose transcript it is are counted from the first one. In its transcript a prompt of anybody else starts none.
   */
  startedBy(placed: PlacedPrompt): StartedTurn | null {
    const started: StartedTurn | null =
      this.transcript.agentId === null ? this.startedInMain(placed) : this.startedByAgent(placed);
    if (started !== null) {
      const { owner, turnIndex, ownIndex }: StartedTurn = started;
      const { rowUuid, followsRowUuid }: PlacedPrompt = placed;
      this.runningTurn = { owner, turnIndex };
      this.runningPrompt = ownIndex === null ? null : { rowUuid, ownIndex, followsRowUuid };
    }

    return started;
  }

  private startedInMain({ prompt, owner, rowUuid, followsRowUuid }: PlacedPrompt): StartedTurn | null {
    const ownIndex: number | null = ownIndexOf(prompt, owner);
    if (ownIndex === null) {
      return null;
    }
    if (!this.isOfTheTranscript(owner)) {
      return { owner, turnIndex: ownIndex, ownIndex: null };
    }

    const turnIndex: number | null = this.countedIndex({ rowUuid, ownIndex, followsRowUuid });

    return turnIndex === null ? null : { owner, turnIndex, ownIndex };
  }

  /** Counts the turn of a numbered prompt of the conversation, or gives `null` when the prompt belongs to the running one. */
  private countedIndex({ rowUuid, ownIndex, followsRowUuid }: NumberedPrompt): number | null {
    const { runningTurn, runningPrompt }: Turns = this;
    if (runningTurn === null || runningPrompt === null) {
      return ownIndex;
    }
    if (rowUuid === runningPrompt.rowUuid) {
      return runningTurn.turnIndex;
    }
    if (ownIndex < runningPrompt.ownIndex) {
      return runningTurn.turnIndex + 1;
    }
    if (ownIndex === runningPrompt.ownIndex) {
      return followsRowUuid === runningPrompt.followsRowUuid ? runningTurn.turnIndex + 1 : null;
    }

    return ownIndex + runningTurn.turnIndex - runningPrompt.ownIndex;
  }

  private startedByAgent({ prompt, owner }: PlacedPrompt): StartedTurn | null {
    if (!this.isOfTheTranscript(owner) || prompt.isCompactionSummary) {
      return null;
    }
    if (this.runningTurn === null) {
      return { owner, turnIndex: 1, ownIndex: null };
    }

    return prompt.origin === PARENT ? { owner, turnIndex: this.runningTurn.turnIndex + 1, ownIndex: null } : null;
  }

  private isOfTheTranscript(owner: FactOwner): boolean {
    const { sessionId, agentId }: TranscriptIdentity = this.transcript;

    return owner.sessionId === sessionId && owner.agentId === agentId;
  }
}

// The prompt of an unknown agent starts a turn too. The rows after it then have none, and not that of an earlier prompt.
// The reader gives a summary no position, because its row repeats that of an earlier turn.
function ownIndexOf({ turnPosition }: PromptFact, owner: FactOwner): number | null {
  const isOfAnAgent: boolean = owner.isKnown && owner.agentId !== null;

  return isOfAnAgent || turnPosition === null ? null : turnPosition.turnIndex;
}
