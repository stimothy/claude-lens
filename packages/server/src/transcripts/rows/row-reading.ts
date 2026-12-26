import { ConversationRowFact, StandaloneRowFact } from "./transcript-fact";

/** What came out of reading one row. The property `outcome` tells the three cases apart. */
export type RowReading = FactReading | NoFactReading | UnknownRowReading;

/** A row that says something the history needs. The property `context` tells the two cases apart. */
export type FactReading = ConversationFactReading | StandaloneFactReading;

/** A row of the conversation that says something the history needs. */
export interface ConversationFactReading extends ReadFact {
  /** What the row says. */
  fact: ConversationRowFact;
  /** Where the row belongs. */
  context: RowContext;
}

/** A row that is not part of the conversation and says something the history needs. */
export interface StandaloneFactReading extends ReadFact {
  /** What the row says. */
  fact: StandaloneRowFact;
  /** Such a row does not say where it belongs, beyond what its fact names. */
  context: null;
}

/** A row of a known kind that no fact is read from. */
export interface NoFactReading {
  /** Marks a known row without a fact. */
  outcome: "noFact";
  /** The kind of the row, such as `attachment`, or `system/informational` for a kind with a subtype. */
  rowType: string;
  /**
   * Where the row belongs, or `null` for a kind of row that does not say. It is also `null` for a prompt that was handed
   * down to an agent, because its time is from before the agent ran.
   */
  context: RowContext | null;
  /**
   * The fields that the context lacks or could not read. The other fields of such a row are not compared with the known
   * ones.
   */
  unknownParts: string[];
}

/** A row of a kind that the reading does not know, such as one that a newer Claude Code has added. */
export interface UnknownRowReading {
  /** Marks an unknown row. */
  outcome: "unknownRow";
  /** The kind that the row says it is, written as in {@link NoFactReading}. */
  rowType: string;
}

/** Where a row belongs: its session, its place in the conversation and its surroundings when it was written. */
export interface RowContext {
  /** The session that the row belongs to, which is the one that it was copied from when the row is a copy. */
  sessionId: string;
  /**
   * The agent whose transcript holds the row, or `null` for the main conversation.
   *
   * It is also `null` when a row of an agent does not name the agent, or not in a form that can be read. A row belongs to
   * the main conversation for certain only when {@link RowContext.isSidechain} is `false`, this is `null` and `agentId` is
   * not among the unknown parts of the reading.
   */
  agentId: string | null;
  /** Whether Claude Code marks the row as one of an agent, or `null` when the row does not say. */
  isSidechain: boolean | null;
  /** Identifies the row. A copy has the ID of the row that it was copied from. */
  uuid: string;
  /**
   * Whether Claude Code copied the row from another session, as it does when it branches one. Its place in the file then
   * says nothing about the session that it belongs to, because not every row of that one was copied.
   */
  isCopy: boolean;
  /**
   * The `uuid` of the row that this one follows in the conversation, or `null` for the first one. A copy with an ID of its
   * own names a row of the branch there, which its original never followed, so for such a copy it is `null` too.
   */
  parentUuid: string | null;
  /** The prompt that the row belongs to, where the row names it. The row of a call does not. */
  promptId: string | null;
  /** When Claude Code wrote the row. */
  time: Date;
  /** The folder that the session was in. */
  folder: string;
  /** What Claude Code names as the Git branch of the folder. It can be `HEAD`, which names no branch. */
  branch: string | null;
  /** The version of Claude Code. */
  version: string | null;
  /** How Claude Code was started, such as `cli`. */
  entrypoint: string | null;
  /** The kind of session in Claude Code's own words, such as `bg`. */
  sessionKind: string | null;
}

/** What the reading of every row with a fact has. */
interface ReadFact {
  /** Marks a row with a fact. */
  outcome: "fact";
  /**
   * The parts of the row that the reading does not know, each by its path, such as `message.usage.new_field`. A field
   * that every known row has and this one lacks is among them, and so is one that is malformed and that the row is read
   * without. The value of both is `null` in the fact or the context.
   *
   * The fact holds without them, but may lack something that they say. A path names fields and never holds a value, so
   * the same part of many rows can be counted as one.
   */
  unknownParts: string[];
}
