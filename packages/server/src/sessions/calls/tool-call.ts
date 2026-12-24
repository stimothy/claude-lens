import { FactOwner } from "../fact-owner";

/** What Claude asked a tool to do, without the text of it. It belongs to whoever owns its call. */
export interface ToolCall {
  /** Identifies the tool call. Its {@link ToolResult} carries the same value. */
  toolUseId: string;
  /** The `messageId` of the API call that asks for the tool. A tool call whose call was never saved is not kept. */
  messageId: string;
  /** What the tool is called, such as `Bash`. */
  name: string | null;
  /** The skill that a call of the tool `Skill` asks for, and `null` for every other tool. */
  skill: string | null;
  /** How long the input is, in the characters of its JSON. */
  inputSize: number | null;
}

/** What a tool gave back, without the text of it. */
export interface ToolResult {
  /** Identifies the {@link ToolCall} that this answers. */
  toolUseId: string;
  /** The conversation that the result was handed to. It counts only while the tool call itself is not known. */
  owner: FactOwner;
  /** When the result was handed to Claude. */
  time: Date;
  /** Whether the tool failed or was refused. */
  isError: boolean;
  /** How long the text of the result is, in characters. */
  textSize: number | null;
  /** The parts of the result that are no text, such as an image. */
  otherParts: ResultPartCount[];
  /**
   * The agent that the result names as started. It holds only for a call of the tool `Agent`, because another tool could
   * give back a field of the same name. The history keeps it as it is, and whoever reads it has to check the tool.
   */
  startedAgentId: string | null;
}

/** How many parts of one kind the result of a tool has. */
export interface ResultPartCount {
  /** The kind in Claude Code's own words, such as `image`. */
  kind: string;
  /** How many there are. */
  count: number;
}
