import { z } from "zod";

import { isWithheld, qualifiedNameOrWithheld, shortNameOrWithheld } from "../row-name";
import { ToolCall } from "./call-facts";

const BLOCKS: z.ZodType<unknown[]> = z.array(z.unknown());
const BLOCK: z.ZodType<Block> = z.object({
  type: z.string(),
  id: z.unknown().optional(),
  input: z.unknown().optional(),
  name: z.unknown().optional(),
});
const SKILL_INPUT: z.ZodType<{ skill: string }> = z.object({ skill: z.string() });

const TOOL_CALL = "tool_use";
// Every type of block that was seen. A new one may be a new way to call a tool, so it is reported.
const KNOWN_BLOCKS: ReadonlySet<string> = new Set(["text", "thinking", TOOL_CALL]);

const SKILL_TOOL = "Skill";

/** What the content of a message says about tools. */
export interface ToolCallsReading {
  /** The tool calls that could be read. */
  toolCalls: ToolCall[];
  /** The parts of the content that could not be read or are not known, each once by its path. */
  unknownParts: string[];
}

interface Block {
  type: string;
  id?: unknown;
  input?: unknown;
  name?: unknown;
}

/**
 * Reads the tool calls out of the content of a message of the model.
 *
 * Nothing in the content makes it fail, because the row also carries the tokens of the call. What it cannot read is
 * reported instead, and a tool call without an ID is left out.
 */
export function readToolCalls(content: unknown): ToolCallsReading {
  const blocks: unknown[] | undefined = BLOCKS.safeParse(content).data;
  if (blocks === undefined) {
    return { toolCalls: [], unknownParts: ["message.content"] };
  }
  const readings: ToolCallsReading[] = blocks.map(readBlock);

  return {
    toolCalls: readings.flatMap((reading: ToolCallsReading): ToolCall[] => reading.toolCalls),
    unknownParts: [...new Set(readings.flatMap((reading: ToolCallsReading): string[] => reading.unknownParts))],
  };
}

function readBlock(candidate: unknown): ToolCallsReading {
  const block: Block | undefined = BLOCK.safeParse(candidate).data;
  if (block === undefined || !KNOWN_BLOCKS.has(block.type)) {
    return { toolCalls: [], unknownParts: ["message.content[].type"] };
  }
  if (block.type !== TOOL_CALL) {
    return { toolCalls: [], unknownParts: [] };
  }
  if (typeof block.id !== "string") {
    return { toolCalls: [], unknownParts: ["message.content[].id"] };
  }

  return readToolCall(block.id, block);
}

function readToolCall(toolUseId: string, block: Block): ToolCallsReading {
  const name: string | null = typeof block.name === "string" ? shortNameOrWithheld(block.name) : null;
  const skill: string | null = name === SKILL_TOOL ? skillIn(block.input) : null;
  const inputSize: number | null = sizeOf(block.input);
  const isSkillUnknown: boolean = name === SKILL_TOOL && (skill === null || isWithheld(skill));

  return {
    toolCalls: [{ toolUseId, name, skill, inputSize }],
    unknownParts: [
      ...(name === null || isWithheld(name) ? ["message.content[].name"] : []),
      // The fields of an input are data of the tool, so nothing below the input is ever named.
      ...(isSkillUnknown || inputSize === null ? ["message.content[].input"] : []),
    ],
  };
}

function skillIn(input: unknown): string | null {
  const skill: string | undefined = SKILL_INPUT.safeParse(input).data?.skill;

  return skill === undefined ? null : qualifiedNameOrWithheld(skill);
}

function sizeOf(input: unknown): number | null {
  if (input === undefined) {
    return null;
  }
  try {
    return JSON.stringify(input).length;
  } catch (error: unknown) {
    // An input that is nested too deep cannot be written as text again. Its size is then reported as unknown.
    if (error instanceof RangeError) {
      return null;
    }
    throw error;
  }
}
