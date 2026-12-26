import { FactOwner, ReadingProgress, TranscriptIdentity, TranscriptSection } from "../../sessions";
import {
  ConversationFactReading,
  readRow,
  RowContext,
  RowReading,
  TranscriptLine,
  UnreadableRowError,
} from "../../transcripts";
import { AgentStarts } from "./agent-starts";
import { addConversationFact } from "./facts/conversation-facts";
import { noFacts, SectionFacts } from "./facts/section-facts";
import { addSessionFact } from "./facts/session-facts";
import { ProblemCounts } from "./problem-counts";
import { StartedTurn, Turns } from "./turns";

// Saving a section holds the write lock of the database, and docs/design/0009-session-store.md gives these limits for it.
const MOST_CALLS = 2500;
const MOST_ROWS = 25_000;

/** Takes the rows that are saved together, turns each into facts and says when no more should be added. */
export class SectionPart {
  private readonly transcript: TranscriptIdentity;
  private readonly turns: Turns;
  private readonly problems: ProblemCounts;
  private readonly starts = new AgentStarts();
  private readonly facts: SectionFacts = noFacts();
  private rowCount = 0;

  /** Takes what goes on from one part to the next: the turn that is running and the problems of the file. */
  constructor(transcript: TranscriptIdentity, turns: Turns, problems: ProblemCounts) {
    this.transcript = transcript;
    this.turns = turns;
    this.problems = problems;
  }

  /** Whether the part has reached one of the limits of a section. */
  get isFull(): boolean {
    return this.facts.calls.length >= MOST_CALLS || this.rowCount >= MOST_ROWS;
  }

  /**
   * Reads one line. A row that cannot be read is counted as a problem and stops nothing.
   *
   * @throws any other error of the reading, which is a mistake in the code.
   */
  read({ text, offset }: TranscriptLine): void {
    this.rowCount += 1;
    let reading: RowReading;
    try {
      reading = readRow(text);
    } catch (error: unknown) {
      if (!(error instanceof UnreadableRowError)) {
        throw error;
      }
      this.problems.countRow("unreadableRow", error.rowType);

      return;
    }

    this.add(reading, offset);
  }

  /** Puts the section together, with how far the file counts as read once it is saved. */
  sectionWith(progress: ReadingProgress): TranscriptSection {
    const { sessionId, agentId }: TranscriptIdentity = this.transcript;

    return { sessionId, agentId, ...this.facts, starts: this.starts.found(), progress };
  }

  private add(reading: RowReading, position: number): void {
    if (reading.outcome === "unknownRow") {
      this.problems.countRow("unknownRow", reading.rowType);

      return;
    }

    this.problems.countUnknownParts(reading.unknownParts);
    if (reading.context === null) {
      if (reading.outcome === "fact") {
        const { transcript }: SectionPart = this;
        addSessionFact(this.facts, reading.fact, { transcript, turn: this.turns.running, position });
      }

      return;
    }

    const owner: FactOwner = this.ownerOf(reading.context, reading.unknownParts);
    this.starts.lookAt(owner, reading.context);
    if (reading.outcome === "fact") {
      this.addToConversation(reading, owner, position);
    }
  }

  private ownerOf({ sessionId, agentId, isSidechain }: RowContext, unknownParts: string[]): FactOwner {
    const isAgentInDoubt: boolean = unknownParts.includes("agentId");

    return FactOwner.ofConversationRow({ sessionId, agentId, isSidechain, isAgentInDoubt }, this.transcript);
  }

  private addToConversation(reading: ConversationFactReading, owner: FactOwner, position: number): void {
    const { fact, context }: ConversationFactReading = reading;
    if (context.isCopy) {
      // Not every row was copied, so the place of a copy tells nothing about the conversation that it belongs to.
      addConversationFact(this.facts, reading, { owner, turn: null, startedTurn: null, position: null });

      return;
    }

    const { uuid: rowUuid, parentUuid: followsRowUuid }: RowContext = context;
    const started: StartedTurn | null =
      fact.kind === "prompt" ? this.turns.startedBy({ prompt: fact, owner, rowUuid, followsRowUuid }) : null;
    addConversationFact(this.facts, reading, {
      owner,
      turn: this.turns.running,
      // The turn of an unknown agent runs as well, so that what follows gets no turn, but nobody can say whose it is.
      startedTurn: owner.isKnown ? started : null,
      position,
    });
  }
}
